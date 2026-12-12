# apps/mac

A menu bar app around the skiff server. Click the icon for the host screen, drop files on the icon or in the popover, or use Send to Phone with skiff in Finder's Services menu to offer them, and get a notification when a phone sends something.

## Popover

The popover shows the server's web host screen (`apps/web/host.html`) in a `WKWebView` (`SkiffUI/Popover/HostWebView.swift`), loaded from `ready.hostUrl`, so the Mac side has one implementation for the app and the CLI. Until the server is ready, or after it stops, a small SwiftUI status view stands in. Settings, Open Folder and Quit stay native in the footer.

The page talks to the app through the `skiff` script message handler (`HostBridge`): `resize` sets the popover height, `pick-files` opens `NSOpenPanel` and offers the chosen paths to the device the page named, `reveal` shows a received file in Finder. The receive folder is changed in Settings, and its path is the Open Folder tooltip. Files dropped on the popover never reach the page as `File` objects: `DropCatchingWebView` takes their paths and calls `window.skiffHost.dropPaths(paths, x, y)`, the page decides the target device as for any drop and answers `offer-paths`, and the app sends `offer` lines with that `target`, so nothing is copied. Files dropped on the menu bar icon go to the only online device, or to every device when there is not exactly one. Finder's right-click Services menu has "Send to Phone with skiff" (`NSServices` in `Info.plist`, handled by `FinderService`), which offers the selected files the same way and opens the popover so the sent card shows.

The popover's behavior is `applicationDefined`: `OutsideClickCloser` closes it on a click in another app, on Escape, or from the icon, but not when the press in another app starts a file drag (the drag pasteboard changed between mouse down and up; a plain click, a trackpad wiggle or a rubber-band selection on the desktop still closes it), so a file can be dragged from Finder into the open popover, and the open panel from Choose files does not close it either. When a phone downloads a file the Mac offered (`download-finished`), `TrackDashboard` posts a "<phone> saved <file>" notification.

## Layout

The package is split into SwiftPM targets so the compiler enforces the dependency direction. Inside each target, folders follow features, the same as `apps/server/src/domain`.

| Target         | Imports                   | Responsibility                                                                                                       |
| -------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `SkiffCore`    | Foundation only           | `<Feature>/Model`, `Port` (protocols) and `UseCase` for `Server`, `Transfer`, `Invite`, `Dashboard`, `Settings`      |
| `SkiffAdapter` | Core, AppKit, system kits | Ports implemented with `Process`, JSON line DTOs, `NSWorkspace`, `UserDefaults`, `SMAppService`, `UserNotifications` |
| `SkiffUI`      | Core, SwiftUI, AppKit     | View models that present the dashboard and call use cases, SwiftUI views, design tokens mirrored from the web        |
| `Skiff`        | everything                | `main.swift`, `AppComposition` (the only place that picks adapters), app delegate, status item with drag and drop    |

Use cases talk to the outside only through ports. `SuperviseServer` owns the server lifecycle and restart rules, `TrackDashboard` turns server events into the `Dashboard` model and notifications, and the view models only forward user intent. `.swiftlint.yml` adds the clean code limits and import rules that SwiftPM cannot express (Core imports only Foundation, UI never imports adapters).

The app starts `skiff-server --control` from its `Resources/server` folder and talks to it in JSON lines (see `packages/contract/src/host.ts`). Closing stdin stops the server, so it never outlives the app, even after a crash.

## Rules

- `AppComposition` in the `Skiff` target is the only place that picks adapters. A new port goes in `SkiffCore`, its implementation in `SkiffAdapter`.
- `swift format lint --strict` checks formatting and `swiftlint lint --strict` (`.swiftlint.yml`) checks the same limits as TypeScript: functions up to 40 lines, cyclomatic complexity 8 (enum switches excluded), at most 4 parameters (group the rest in a struct), no force unwrapping, no comments, and the import rules between targets.
- Design tokens in `SkiffUI/Common/Tokens.swift` mirror `apps/web/src/styles.css` by name.
- The popover opens from `PopoverAnchorWindow`, a transparent panel placed where the status item is at that moment, not from the status item button. `NSPopover` follows its positioning view, and menu bar managers such as Hidden Bar or Bartender move the status item off screen when they collapse, which used to drag the open popover to the left edge. When the item is already off screen, `PopoverAnchorPlacement` puts the anchor at the right end of the menu bar.
- The popover keeps `NSPopover`'s own material: the web view does not draw a background and the page sets a transparent body in the `mac` shell, and the settings page uses the translucent `card` fill with a `cardLine` hairline (`glassCard()`).
- The status view shows `Wordmark`, the same Skiff Wordmark font and gradient as the web pages: it flows while an invite is shown (`Dashboard.readiness == .ready`), holds still while starting and turns grey when stopped or offline. `Resources/Fonts/skiff-wordmark.ttf` is copied into the bundle by `make-app.sh` and registered through `ATSApplicationFontsPath`; outside the bundle (`swift run`, tests) the view falls back to SF Rounded Black.
- `Tests/SkiffAdapterTests/HostProtocolFixtureTests.swift` decodes every line of `packages/contract/fixtures/host-events.jsonl` and encodes every command to the lines of `host-commands.jsonl`, so a protocol change updates the fixtures, the TypeScript contract and the DTOs here together.

## Commands

Lint needs SwiftLint (`brew install swiftlint`).

```bash
pnpm --filter @skiff/mac test   # Core use case tests with fakes, adapter tests
pnpm --filter @skiff/mac app    # build/skiff.app (Bun server executable and phone page inside)
pnpm --filter @skiff/mac dmg    # build/skiff-<version>.dmg, ad-hoc signed
./scripts/make-icon.sh              # redraw Resources/AppIcon.icns
```

To run the debug build without bundling, point it at a server binary and the phone page: `SKIFF_SERVER` (for example `apps/server/bundle/skiff-server` after `pnpm --filter @skiff/server compile`) and `SKIFF_WEB_ROOT`.

## Distribution

`make-dmg.sh` alone builds an ad-hoc signed dmg, whose first launch needs right-click, Open. `notarize.sh` builds a notarized one: it signs the server binary with the hardened runtime and `Server.entitlements` (JIT and executable memory, which Bun's JavaScript engine needs under the hardened runtime that notarization requires) before signing the app. Apple Silicon only, because the server binary is built for arm64. Building the app needs Bun (`.bun-version`).

Signing needs a **Developer ID Application** certificate and its private key in the keychain (the maintainer's Mac has one; on another Mac import its `.p12` backup) and notary credentials saved with `xcrun notarytool store-credentials`. Then this builds, signs, notarizes and staples `build/skiff-<version>.dmg`:

```bash
DEVELOPER_ID="Developer ID Application: Name (TEAMID)" NOTARY_PROFILE=skiff ./scripts/notarize.sh
```

### App size

The app is about 61 MB. The server ships as one executable built by `bun build --compile` from the esbuild bundle (60 MB). Measured on 2026-11-24:

| Runtime                                  | Server size    | Notes                                                                                                                |
| ---------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `bun build --compile` (Bun 1.3, current) | 60 MB          | CI runs the process e2e test (invite, download, resumable upload, session check, stdin shutdown) against this binary |
| Node 24 binary + esbuild bundle (before) | 121 MB         | Still the runtime for development and every other test                                                               |
| Node single executable application       | 120 MB or more | Embeds the same `node` binary, so it cannot be smaller                                                               |

The app went from 117 MB to 61 MB. Bun reports `process.resourceUsage().maxRSS` in bytes rather than KiB, which the speed log accounts for.
