# ferry

Send files and text between a Mac and a phone on the same Wi-Fi. The phone needs only a browser.

<p align="center"><img src=".github/readme/phone.png" alt="The ferry page on a phone" width="300"></p>

## Install

Download `ferry-0.2.4.dmg` from [Releases](https://github.com/seeeeeeong/ferry/releases), drag ferry to Applications and launch it. A ferry icon appears in the menu bar. Requires macOS 13 or later on Apple Silicon.

## Use

1. Click the ferry icon and scan the QR code with the phone's camera.
2. On the phone, tap **Choose files**. They land in `~/Downloads`.
3. To send the other way, drop files on the menu bar icon. They appear on the phone at once.

Text and pasted images go to and from the Mac clipboard. An upload that stops halfway continues when you pick the same file again.

Without the app, from a clone:

```bash
pnpm install && pnpm build
pnpm start -- ~/Movies/clip.mov
```

## Security

The QR code carries a token that expires after 10 minutes and is exchanged for an HttpOnly cookie. Everything stays on the local network, but the phone talks plain HTTP, so use a network you trust, such as your own hotspot.

## Development

```bash
corepack enable && pnpm install
pnpm verify
```

Needs Node 24, pnpm, Xcode Command Line Tools, Bun and SwiftLint. The layout and rules are in [AGENTS.md](AGENTS.md); signing and notarizing are in [apps/mac/AGENTS.md](apps/mac/AGENTS.md).
