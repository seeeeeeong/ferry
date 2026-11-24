# localdrop for Mac

A menu bar app around the localdrop server. Click the icon for the QR code, drop files on the icon or the popover to offer them to the phone, and get a notification when the phone sends something.

## Layout

The package is split into SwiftPM targets so the compiler enforces the dependency direction. Inside each target, folders follow features, the same as `apps/server/src/domain`.

| Target             | Imports                   | Responsibility                                                                                                       |
| ------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `LocaldropCore`    | Foundation only           | `<Feature>/Model`, `Port` (protocols) and `UseCase` for `Server`, `Transfer`, `Invite`, `Dashboard`, `Settings`      |
| `LocaldropAdapter` | Core, AppKit, system kits | Ports implemented with `Process`, JSON line DTOs, `NSWorkspace`, `UserDefaults`, `SMAppService`, `UserNotifications` |
| `LocaldropUI`      | Core, SwiftUI, AppKit     | View models that present the dashboard and call use cases, SwiftUI views, design tokens mirrored from the web        |
| `Localdrop`        | everything                | `main.swift`, `AppComposition` (the only place that picks adapters), app delegate, status item with drag and drop    |

Use cases talk to the outside only through ports. `SuperviseServer` owns the server lifecycle and restart rules, `TrackDashboard` turns server events into the `Dashboard` model and notifications, and the view models only forward user intent. `.swiftlint.yml` adds the clean code limits and import rules that SwiftPM cannot express (Core imports only Foundation, UI never imports adapters).

The app starts `node localdrop-server.mjs --control` from its `Resources/server` folder and talks to it in JSON lines (see `packages/contract/src/host.ts`). Closing stdin stops the server, so it never outlives the app, even after a crash.

## Commands

Lint needs SwiftLint (`brew install swiftlint`).

```bash
pnpm --filter @localdrop/mac test   # Core use case tests with fakes, adapter tests
pnpm --filter @localdrop/mac app    # build/localdrop.app (server bundle, Node, phone page inside)
pnpm --filter @localdrop/mac dmg    # build/localdrop-<version>.dmg, ad-hoc signed
./scripts/make-icon.sh              # redraw Resources/AppIcon.icns
```

To run the debug build without bundling, point it at a server: `LOCALDROP_NODE`, `LOCALDROP_SERVER_SCRIPT` and `LOCALDROP_WEB_ROOT`.

## Distribution

The dmg is ad-hoc signed, so the first launch needs right-click, Open. The bundled `node` keeps the Node.js project's own Developer ID signature. Apple Silicon only, because the bundled Node is arm64.

To remove the Gatekeeper warning, create a **Developer ID Application** certificate (Xcode, Settings, Accounts), save notary credentials with `xcrun notarytool store-credentials`, then run:

```bash
DEVELOPER_ID="Developer ID Application: Name (TEAMID)" NOTARY_PROFILE=localdrop ./scripts/notarize.sh
```
