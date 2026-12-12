# Skiff

[![ci](https://github.com/seeeeeeong/skiff/actions/workflows/ci.yml/badge.svg)](https://github.com/seeeeeeong/skiff/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/seeeeeeong/skiff)](LICENSE)

**Files and text between your Mac and your phone, over your own Wi-Fi.**

A menu bar app on the Mac shows a QR code; the phone scans it and opens a page in its browser. No app on the phone, no cable, no account, and nothing goes over the internet.

```
Phone browser ─▶ Wi-Fi or hotspot (local only) ─▶ skiff on the Mac ─▶ ~/Downloads
```

## What it does

- **Phone to Mac.** Photos, videos or any file land in `~/Downloads`.
- **Mac to phone.** Drop files on the popover or the menu bar icon, or use Finder, Services, Send to Phone with skiff. The phone asks to save them.
- **Text both ways.** Text and pasted images go to and from the Mac clipboard.
- **Resumable.** A transfer that stops halfway, even across a restart, continues when you pick the same file again.
- **Scan once.** After the first QR code, the phone reopens `http://skiff.local` from its Home Screen.
- **Devices you approve.** A browser without the QR code asks to join with a 4-digit code that you approve on the Mac.

## How it works

The Mac runs a small HTTP server on the local network and announces it as `skiff.local`. The phone page reads each file in 8 MB chunks and sends them with CRC32 checksums. The Mac writes each chunk at its offset into a part file and renames it into `~/Downloads` when every byte has arrived. Progress is checkpointed to disk, so a crash loses at most a few seconds.

## Install

Mac: download the signed, notarized `.dmg` from [Releases](https://github.com/seeeeeeong/skiff/releases/latest), drag skiff to Applications and launch it. Click the menu bar icon and scan the QR code with the phone's camera.

Phone: nothing to install. Safari on iOS, Chrome or Samsung Internet on Android.

Without the app, from a clone (prints the QR code in the terminal):

```bash
pnpm install && pnpm build
pnpm start -- ~/Movies/clip.mov
```

## Limits

macOS 13+ on Apple Silicon. Both devices must be on the same network, and the Mac must be awake. Guest and office Wi-Fi often keep devices apart; a phone hotspot works. A phone browser cannot save on its own, so files from the Mac wait for a tap on Save. Unfinished uploads are kept for an hour, and phones not seen for 90 days are forgotten.

## FAQ

**Is it encrypted?** No. The phone talks plain HTTP. Traffic stays on the local network, so use one you trust, such as your own hotspot.

**Who can connect?** Only a phone that scanned the QR code or that you approved. The QR token is one-time and expires after 10 minutes; the phone trades it for an HttpOnly cookie, and the Mac keeps only its SHA-256. Requests with a foreign `Host` or `Origin` are refused.

**Why a bookmark, not a web app?** On iOS a Home Screen web app keeps its own cookies apart from Safari, so the Mac would see a new device each time.

## License

[MIT](LICENSE). The wordmark font is cut from Nunito and keeps its [SIL Open Font License](apps/web/src/assets/fonts/OFL.txt). Build instructions and code layout are in [AGENTS.md](AGENTS.md).
