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

The app starts `node ferry-server.mjs --control` from its `Resources/server` folder and talks to it in JSON lines (see `packages/contract/src/host.ts`). Closing stdin stops the server, so it never outlives the app, even after a crash.

## Commands

Lint needs SwiftLint (`brew install swiftlint`).

```bash
pnpm --filter @ferry/mac test   # Core use case tests with fakes, adapter tests
pnpm --filter @ferry/mac app    # build/ferry.app (server bundle, Node, phone page inside)
pnpm --filter @ferry/mac dmg    # build/ferry-<version>.dmg, ad-hoc signed
./scripts/make-icon.sh              # redraw Resources/AppIcon.icns
```

To run the debug build without bundling, point it at a server: `FERRY_NODE`, `FERRY_SERVER_SCRIPT` and `FERRY_WEB_ROOT`.

## Distribution

The dmg is ad-hoc signed, so the first launch needs right-click, Open. The bundled `node` keeps the Node.js project's own Developer ID signature. Apple Silicon only, because the bundled Node is arm64.

To remove the Gatekeeper warning, create a **Developer ID Application** certificate (Xcode, Settings, Accounts), save notary credentials with `xcrun notarytool store-credentials`, then run:

```bash
DEVELOPER_ID="Developer ID Application: Name (TEAMID)" NOTARY_PROFILE=ferry ./scripts/notarize.sh
```

### App size

The app is about 117 MB, almost all of it the bundled `node` binary (120 MB uncompressed; the server bundle is 1.4 MB). Measured on 2026-11-24:

| Runtime                                   | Server size    | Notes                                                                                                                                                                                                                                                         |
| ----------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 24 binary + esbuild bundle (current) | 121 MB         | The reference runtime; every test runs on it                                                                                                                                                                                                                  |
| Node single executable application        | 120 MB or more | Embeds the same `node` binary, so it cannot be smaller                                                                                                                                                                                                        |
| `bun build --compile` (Bun 1.3)           | 60 MB          | Uploads, checksums, the speed probes and stdin shutdown worked in a smoke test, with flat memory (about 118 MB RSS through a 1 GB probe). `process.resourceUsage().maxRSS` is reported in bytes instead of KiB, and the e2e suite has not been run against it |

Switching to Bun would roughly halve the app and the dmg. It stays on Node until the e2e suite runs against the Bun binary in CI.
