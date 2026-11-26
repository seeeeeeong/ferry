# ferry

Send files and text between your laptop and your phone on the same Wi-Fi or hotspot. The phone needs only a browser: scan the QR code the laptop shows and the page opens. Nothing goes over the internet.

How the security holes, the upload bottlenecks and the app size were found and fixed, with numbers: [docs/engineering-notes.md](docs/engineering-notes.md).

## Requirements

A fresh clone builds on a Mac with these tools. No secrets or `.env` file are needed.

| Tool                            | Version                               | Needed for                                          |
| ------------------------------- | ------------------------------------- | --------------------------------------------------- |
| macOS on Apple Silicon          | macOS 13 or later                     | The app bundles an arm64 server binary              |
| Node.js                         | 24 or later (`.nvmrc`)                | Server, phone page and tooling                      |
| pnpm                            | 11 (`packageManager`), via `corepack` | The workspace                                       |
| Xcode or the Command Line Tools | Swift 5.9 or later                    | `pnpm build` also builds the menu bar app           |
| Bun                             | `.bun-version`                        | The server executable inside the app (`app`, `dmg`) |
| SwiftLint                       | any recent (`brew install swiftlint`) | `pnpm lint` and `pnpm verify`                       |

```bash
corepack enable
pnpm install
pnpm verify                     # format, lint, typecheck, tests, build
pnpm --filter @ferry/mac app    # apps/mac/build/ferry.app
```

Signing and notarizing a dmg also needs the Developer ID certificate and notary credentials; see [apps/mac/AGENTS.md](apps/mac/AGENTS.md#distribution).

## Mac app

`apps/mac` is a menu bar app that bundles everything: click the icon for the QR code, drop files on the icon to offer them, get a notification when the phone sends something. Build it with `pnpm --filter @ferry/mac app` (or `dmg`). Details in [apps/mac/AGENTS.md](apps/mac/AGENTS.md).

## Use from the terminal

```bash
pnpm install
pnpm build
pnpm start                      # show the QR code
pnpm start -- ~/Movies/a.mov    # also offer a file to the phone
```

- Phone to laptop: tap **Choose files**. Files land in `~/Downloads` (change with `--dir`). The page shows progress, live speed and time left.
- Laptop to phone: pass files on the command line, or drag them into the terminal and press Enter. They appear on the phone instantly. Tap a file to download it; PDFs, pictures, video and text also get **Open**, which shows them in the browser (some Android browsers drop every PDF download, but can save one from the viewer).
- Text: **Send to Mac** puts text on the Mac clipboard, **Copy from Mac** brings the Mac clipboard to the phone.
- The terminal logs the size and speed of every transfer, so you can compare it with AirDrop.

Options: `--port`, `--dir`, `--ttl` (minutes an invite link stays valid). Run `pnpm start -- --help` for details.

## Speed tips

- On an iPhone hotspot, turn off **Maximize Compatibility** so it runs on 5 GHz.
- A USB cable hotspot skips Wi-Fi entirely; ferry works over it unchanged.
- Pick videos from the Files app to send originals; the Photos picker may convert them first.

Paste an image into the Text box on the phone and it goes straight onto the Mac clipboard, ready for `⌘V`. The image is also saved in the receive folder.

If the connection drops mid-upload (a locked screen, a Wi-Fi blip), the page retries and continues from the last chunk the Mac confirmed; picking the same file again also resumes it. Every 8 MB chunk carries a CRC32 checksum, so a damaged chunk is resent instead of saved.

Measured numbers and the device checklist live in [docs/benchmarks](docs/benchmarks/README.md).

## Security

The invite link carries a random token that expires after `--ttl` minutes and is exchanged for an HttpOnly, `SameSite=Lax` cookie. Every page and API request needs that cookie, including requests from the Mac itself. The cookie is `Lax` rather than `Strict` because the phone opens the invite from the camera app, and browsers drop a `Strict` cookie on that redirect.

| Threat                                                                    | Defense                                                                                                                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Someone else on the same Wi-Fi opens the page                             | No cookie without the current QR code, so `401`                                                                                                              |
| A website open in the Mac's browser posts a form to the local port (CSRF) | The cookie is not sent with cross-site posts or fetches, and state-changing requests whose `Origin` differs from `Host` get `403`                            |
| A website rebinds its own domain to the Mac's address (DNS rebinding)     | Only address literals and `localhost` are accepted as `Host`; any other name gets `403`                                                                      |
| Someone sniffs the Wi-Fi                                                  | Not covered. The phone talks plain HTTP because a LAN address cannot get a certificate the phone trusts. Use a network you control, such as your own hotspot |

The menu bar app talks to the server over stdin and stdout, not HTTP, so no request is trusted by its source address.
