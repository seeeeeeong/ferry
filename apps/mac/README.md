# localdrop for Mac

A menu bar app around the localdrop server. Click the icon for the QR code, drop files on the icon or the popover to offer them to the phone, and get a notification when the phone sends something.

## Layout

| Path                             | Responsibility                                                                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `Sources/LocaldropCore`          | Pure code, no AppKit: `HostEvent` / `HostCommand` codec, JSON line buffer, `AppState` reducer, restart policy, size and speed formatting |
| `Sources/Localdrop/App`          | Entry point, app delegate, status item with drag and drop                                                                                |
| `Sources/Localdrop/Presentation` | SwiftUI popover, settings page, `AppModel`, design tokens mirrored from `apps/web/src/styles.css`                                        |
| `Sources/Localdrop/Support`      | Server child process, bundled file lookup, preferences, notifications, login item, QR rendering                                          |

The app starts `node localdrop-server.mjs --control` from its `Resources/server` folder and talks to it in JSON lines (see `packages/contract/src/host.ts`). Closing stdin stops the server, so it never outlives the app, even after a crash.

## Commands

```bash
pnpm --filter @localdrop/mac test   # LocaldropCore tests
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
