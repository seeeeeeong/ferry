<div align="center">

<img src=".github/readme/icon.png" width="96" alt="">

# ferry

### Mac to phone, over your own Wi-Fi.

Send files and text between a Mac and a phone on the same network.
No app on the phone, no cable, no account, and nothing goes over the internet.

[**Download for Mac**](https://github.com/seeeeeeong/ferry/releases/latest) · [How it works](#how-it-works) · [Security](#security)

![macOS 13+](https://img.shields.io/badge/macOS-13%2B-0a84ff?style=flat-square)
![Apple Silicon](https://img.shields.io/badge/Apple%20Silicon-required-0a84ff?style=flat-square)
![Release](https://img.shields.io/github/v/release/seeeeeeong/ferry?style=flat-square&label=release)
![Phone app](https://img.shields.io/badge/phone%20app-not%20required-2da44e?style=flat-square)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.png">
  <img src=".github/readme/hero.png" width="760" alt="The ferry popover on a Mac next to the ferry page on a phone">
</picture>

</div>

## What it does

- **Phone to Mac.** Pick photos, videos or any file on the phone. They land in `~/Downloads`.
- **Mac to phone.** Drop files on the ferry popover or its menu bar icon, or right-click them in Finder and choose Services, Send to Phone with ferry. The phone asks to save them, and the Mac tells you when it has.
- **Text both ways.** Text and pasted images go to and from the Mac clipboard.
- **Large files that survive interruptions.** A transfer that stops halfway, even across a restart of ferry, continues when you pick the same file again.
- **Scan once.** The first connection uses a QR code. After that the phone reopens `http://ferry.local` from its Home Screen.
- **Devices you approve.** ferry remembers each phone. A browser without the QR code asks to join and shows a 4-digit code that you approve on the Mac.
- **Local only.** Files go straight from one device to the other. There is no cloud service and no account.

## Download

|           |                                                                           |                                                                 |
| --------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Mac**   | macOS 13 or later, Apple Silicon. Signed and notarized.                   | [Download](https://github.com/seeeeeeong/ferry/releases/latest) |
| **Phone** | Nothing to install. Safari on iOS, Chrome or Samsung Internet on Android. |                                                                 |

## Getting started

1. **Install.** Open the `.dmg`, drag ferry to Applications and launch it. A ferry icon appears in the menu bar.
2. **Connect.** Click the icon and scan the QR code with the phone's camera. The ferry page opens in the phone's browser.
3. **Send.** On the phone, tap the Mac to pick files. On the Mac, drop files on the popover or the menu bar icon.
4. **Keep it.** Add the page to the phone's Home Screen. Next time, open it from there without scanning.

## Good to know

- Both devices must be on the same network. A phone hotspot works well. Guest and office Wi-Fi often stop devices from seeing each other; use a hotspot there.
- The Mac must be awake with ferry running.
- A phone browser cannot save a file on its own, so files from the Mac wait for a tap on Save. With the page open the phone asks at once; otherwise it asks the next time the page opens.
- `ferry.local` needs a browser that resolves local names. When it does not, the phone stays on the address from the QR code and everything still works.
- The Home Screen shortcut is a plain bookmark, not a web app. On iOS a web app keeps its own cookies apart from Safari, so the Mac would see a new device each time.
- Unfinished uploads are kept for an hour after their last chunk, including across a restart.
- Phones not seen for 90 days are forgotten. Forget one sooner from the popover and its access stops at once.

## How it works

The Mac runs a small HTTP server on the local network and announces it as `ferry.local`. The phone page reads each file in 8 MB chunks and sends them with CRC32 checksums. The Mac writes each chunk at its offset into a part file and renames it into `~/Downloads` when every byte has arrived. Progress is checkpointed to disk, so a crash loses at most a few seconds.

## Security

- The QR code carries a one-time token that expires after 10 minutes. The phone trades it for an HttpOnly cookie, and the Mac stores only its SHA-256.
- A browser without the QR code can only ask to join. The Mac shows its 4-digit code to approve or decline. At most three requests wait at a time, and each expires after two minutes.
- The Mac screen answers only to the Mac itself. A phone cannot open it, whatever it sends.
- Requests with a foreign `Host` or `Origin` are refused, which stops DNS rebinding and cross-site writes.
- The phone talks plain HTTP. Traffic stays on the local network but is not encrypted, so use a network you trust, such as your own hotspot.

## Command line

ferry also runs without the app, from a clone. It prints the QR code in the terminal and opens the Mac screen in a browser.

```bash
pnpm install && pnpm build
pnpm start -- ~/Movies/clip.mov
```

`pnpm start -- --help` lists the options.

## Development

```bash
corepack enable && pnpm install
pnpm verify
```

Needs Node 24, pnpm, Xcode Command Line Tools, Bun and SwiftLint. The layout and rules are in [AGENTS.md](AGENTS.md); signing and notarizing are in [apps/mac/AGENTS.md](apps/mac/AGENTS.md).

## License

[MIT](LICENSE). The Ferry Wordmark font is cut from Nunito and keeps its [SIL Open Font License](apps/web/src/assets/fonts/OFL.txt).
