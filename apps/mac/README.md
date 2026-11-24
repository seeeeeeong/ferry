# ferry for Mac

A menu bar app around the ferry server. Click the icon for the QR code, drop files on the icon or the popover to offer them to the phone, and get a notification when the phone sends something.

## Layout

The package is split into SwiftPM targets so the compiler enforces the dependency direction. Inside each target, folders follow features, the same as `apps/server/src/domain`.

| Target         | Imports                   | Responsibility                                                                                                       |
| -------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `FerryCore`    | Foundation only           | `<Feature>/Model`, `Port` (protocols) and `UseCase` for `Server`, `Transfer`, `Invite`, `Dashboard`, `Settings`      |
| `FerryAdapter` | Core, AppKit, system kits | Ports implemented with `Process`, JSON line DTOs, `NSWorkspace`, `UserDefaults`, `SMAppService`, `UserNotifications` |
| `FerryUI`      | Core, SwiftUI, AppKit     | View models that present the dashboard and call use cases, SwiftUI views, design tokens mirrored from the web        |
| `Ferry`        | everything                | `main.swift`, `AppComposition` (the only place that picks adapters), app delegate, status item with drag and drop    |

Use cases talk to the outside only through ports. `SuperviseServer` owns the server lifecycle and restart rules, `TrackDashboard` turns server events into the `Dashboard` model and notifications, and the view models only forward user intent. `.swiftlint.yml` adds the clean code limits and import rules that SwiftPM cannot express (Core imports only Foundation, UI never imports adapters).

The app starts `ferry-server --control` from its `Resources/server` folder and talks to it in JSON lines (see `packages/contract/src/host.ts`). Closing stdin stops the server, so it never outlives the app, even after a crash.

## Commands

Lint needs SwiftLint (`brew install swiftlint`).

```bash
pnpm --filter @ferry/mac test   # Core use case tests with fakes, adapter tests
pnpm --filter @ferry/mac app    # build/ferry.app (server bundle, Node, phone page inside)
pnpm --filter @ferry/mac dmg    # build/ferry-<version>.dmg, ad-hoc signed
./scripts/make-icon.sh              # redraw Resources/AppIcon.icns
```

To run the debug build without bundling, point it at a server binary and the phone page: `FERRY_SERVER` (for example `apps/server/bundle/ferry-server` after `pnpm --filter @ferry/server compile`) and `FERRY_WEB_ROOT`.

## Distribution

The dmg is ad-hoc signed, so the first launch needs right-click, Open. `notarize.sh` signs the server binary with the hardened runtime and `Server.entitlements` (JIT and executable memory, which Bun's JavaScript engine needs) before signing the app. Apple Silicon only, because the server binary is built for arm64. Building the app needs Bun (`.bun-version`).

To remove the Gatekeeper warning, create a **Developer ID Application** certificate (Xcode, Settings, Accounts), save notary credentials with `xcrun notarytool store-credentials`, then run:

```bash
DEVELOPER_ID="Developer ID Application: Name (TEAMID)" NOTARY_PROFILE=ferry ./scripts/notarize.sh
```

### App size

The app is about 61 MB. The server ships as one executable built by `bun build --compile` from the esbuild bundle (60 MB). Measured on 2026-11-24:

| Runtime                                  | Server size    | Notes                                                                                                                |
| ---------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `bun build --compile` (Bun 1.3, current) | 60 MB          | CI runs the process e2e test (invite, download, resumable upload, session check, stdin shutdown) against this binary |
| Node 24 binary + esbuild bundle (before) | 121 MB         | Still the runtime for development and every other test                                                               |
| Node single executable application       | 120 MB or more | Embeds the same `node` binary, so it cannot be smaller                                                               |

The app went from 117 MB to 61 MB. Bun reports `process.resourceUsage().maxRSS` in bytes rather than KiB, which the speed log accounts for.
