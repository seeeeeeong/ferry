# apps/server

The CLI and HTTP server (Fastify) that runs on the Mac. It finds a LAN address, prints or emits an invite, and serves the phone page and the API. Node 24 in development and tests; the menu bar app ships it as one Bun executable.

## Commands

```bash
pnpm --filter @skiff/server test      # unit tests in test/unit, real HTTP in test/e2e
pnpm --filter @skiff/server build     # tsc, then an esbuild bundle in bundle/
pnpm --filter @skiff/server compile   # bundle/skiff-server, one Bun executable (needs Bun from .bun-version)
pnpm build && pnpm start -- ~/Movies/a.mov   # from the root: start and offer a file
```

Options are in `src/common/cli/usage.ts`: `--port`, `--dir`, `--state-dir`, `--no-local-name`, `--no-open`, `--ttl`, `--control` (JSON lines for the menu bar app), `--web-root`, `--bench <csv>`, and `--signal <wss-url>` with `--remote-page <url>` (remote mode; one without the other is a usage error).

## Layout

The root of `src` holds only the CLI entry `main.ts`, the composition root `app/`, `common/` and `domain/`.

- `common/`: code that knows nothing about the domain. Lint rejects any import of `domain/` from here.
- `domain/<feature>/`: `model/` (pure types and policies), `port/` (interfaces), `usecase/`, `adapter/` (Fastify routes, files, OS, external commands).
- Dependencies point inward. A model imports only models of its feature, a port only models, a use case models, ports and other features' use cases. An adapter never imports another feature's adapter. `app/` is the only place that picks implementations. `eslint.config.mjs` enforces all of this.
- A use case cannot import `common/`, so each feature declares the small ports it needs (`Clock` lives in `bench`, `session` and `transfer`). `common/time/system-clock.ts` satisfies all of them structurally.

| Path                    | Responsibility                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`           | Reads arguments and config, picks the terminal or JSON line reporter, starts skiff, refreshes the invite and reads stdin (dropped paths, or `HostCommand` lines with `--control`)                                                                                                                                                                  |
| `src/app/`              | The composition root: `core.ts` builds the shared stores and event streams, `routes.ts` the adapters and use cases behind every route, `start-skiff.ts` starts listening, `remote.ts` starts remote mode, `host-command.ts` runs a `HostCommand`                                                                                                   |
| `src/common/cli/`       | Argument parsing (`parse-args.ts` drops a leading `--` from `pnpm start --`), usage text, the terminal reporter with the QR code, the JSON line reporter and `HostCommand` reader for `--control`, dropped paths                                                                                                                                   |
| `src/common/config/`    | Turns arguments into `Config` with defaults: port, receive folder, state folder, invite TTL, web root, bench log                                                                                                                                                                                                                                   |
| `src/common/http/`      | Fastify setup, `request-guard.ts` (runs before every route), server-sent events, `Content-Disposition`, the plain message page                                                                                                                                                                                                                     |
| `src/common/power/`     | `KeepAwake` counts transfer requests and holds a `SleepBlocker` while any is open and for 30 seconds after the last; on macOS that is `/usr/bin/caffeinate -i -w <server pid>`, which also exits with the server                                                                                                                                   |
| `src/common/events/`    | `EventStream`, the in-process publish and subscribe used for host and phone events                                                                                                                                                                                                                                                                 |
| `src/domain/network/`   | Picks the share address from the OS interfaces (`lan-address-policy.ts` skips loopback, virtual and VPN interfaces)                                                                                                                                                                                                                                |
| `src/domain/invite/`    | Builds the invite URL and hands it to a presenter, which turns it into a `HostEvent`                                                                                                                                                                                                                                                               |
| `src/domain/session/`   | Invite tokens, remembered devices, `GET /join` that trades a token for the cookie, `authorize-request.ts` that every page and `/api` route goes through, and which devices are online. Details below                                                                                                                                               |
| `src/domain/transfer/`  | Mac to phone (outbox, offer, withdraw, download) and phone to Mac (resumable upload). Details below                                                                                                                                                                                                                                                |
| `src/domain/clipboard/` | Text both ways and images to the Mac clipboard (`mac-clipboard.ts` runs `pbcopy`, `pbpaste` and `osascript`)                                                                                                                                                                                                                                       |
| `src/domain/host/`      | The host screen's API: the folded `HostState`, host events over SSE, commands over HTTP, the staging folder, the invite QR as SVG, Finder reveal                                                                                                                                                                                                   |
| `src/domain/remote/`    | Remote mode: keeps a WebSocket to the signaling server, matches a phone's key id to the invite token or a remembered device's remote key, runs the handshake from `@skiff/remote`, greets the phone (`GreetPhone` registers it through `RedeemInvite`) and keeps the channel. Remote keys and the host secret live in `remote.json`. Details below |
| `src/domain/bench/`     | `--bench` only: discard and zero routes, and a CSV line per probe and per real transfer with throughput and peak memory                                                                                                                                                                                                                            |

## HTTP

| Route                                                      | Purpose                                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET /join?t=`                                             | Redeem the invite once, remember the device, set the `HttpOnly`, `SameSite=Lax` cookie, redirect     |
| `GET /join?h=`                                             | Redeem a hand-off token from `POST /api/handoff`: the same device gets a new cookie on this address  |
| `GET`, `POST /api/access`                                  | Without a QR code: ask the Mac to approve this browser, then poll until approved or declined         |
| `GET /api/hello`, `POST /api/handoff`, `GET /api/ping`     | The Mac and device names and `skiff.local`, a one-minute hand-off token, a reachability check        |
| `/host.html`, `/api/host/*`                                | The host screen and its API, only from this Mac with the host cookie. Details below                  |
| `GET /api/events`                                          | Server-sent events for the phone (`outbox-changed`, `files-received`, `text-received`)               |
| `GET /api/outbox`, `GET /api/outbox/:id/download`          | Files the Mac offers to this device (to every device, or to this one)                                |
| `GET /api/outbox/:id/view`                                 | The same file `inline`, only for types in `viewableType` (`@skiff/contract`), else `415`             |
| `POST /api/uploads`, `PATCH` and `DELETE /api/uploads/:id` | Resumable upload                                                                                     |
| `GET /api/uploads`                                         | Unfinished files (name, size, bytes received), newest first, so the phone can offer to continue them |
| `GET /api/receive-folder`                                  | Where uploads land, shown on the phone                                                               |
| `POST /api/text`, `GET /api/clipboard`                     | Text to the Mac clipboard, Mac clipboard to the phone                                                |
| `POST /api/bench/sink`, `GET /api/bench/source?bytes=`     | `--bench` only                                                                                       |

`request-guard.ts` rejects a `Host` that is not an IP literal, `localhost` or exactly `skiff.local` (DNS rebinding) and a state-changing request whose `Origin` differs from `Host`, both with `403`. There is no exception for loopback: the menu bar app talks over stdin.

The cookie is `Lax` because the phone opens the invite from the camera app, and a `Strict` cookie is dropped on that redirect. Cross-site writes are still stopped by the `Origin` check.

The phone's `outbox-changed` event carries no items; the phone reads `GET /api/outbox` again, which lists only what is offered to it, so one phone never learns what another was sent.

## Address

Without `--port` the server tries port 80 and falls back to any free port when 80 is taken or refused (`EADDRINUSE`, `EACCES`; Linux refuses ports under 1024). On macOS it announces `skiff.local` at the share address with `dns-sd -P` (`domain/network/adapter/dns-sd-announcer.ts`) and announces again when the address changes, so the phone can open `http://skiff.local` (with the port when it is not 80). `dns-sd` runs under `/bin/sh`, which kills it when the server's pipe closes, so a crashed server does not leave the name behind. `--no-local-name` turns this off; the tests pass it, and in-process tests leave `announceName` false.

The QR code keeps the IP address because it always works. The phone page then checks `GET /api/ping` on `skiff.local` with a `no-cors` request; when that answers it asks `POST /api/handoff` for a token and moves to `http://skiff.local/join?h=`, which gives the same device a new cookie there and lands on `/?welcome=1`. If the phone already holds a valid cookie on `skiff.local` for another remembered device, the hand-off folds the device that just joined into that one instead of keeping both: a phone that scans the QR again after the Mac's IP changed stays one device. Cookies belong to one address, so the move needs this extra step. A phone whose browser cannot resolve `.local` stays on the IP address.

## Devices

Redeeming an invite remembers the phone as a `Device` in `devices.json` in the state folder (`~/Library/Application Support/skiff` on macOS, `$XDG_STATE_HOME/skiff` elsewhere, or `--state-dir`). The cookie holds a 32 byte secret with a `Max-Age` of 400 days, the most Chrome keeps; the file holds only its SHA-256, next to a public `id` that host events and commands use. An invite token works once: redeeming it clears the invite and the next refresh shows a new code. Devices not seen for 90 days are dropped at start.

The name comes from the user agent and is only a guess (`iPhone`, `iPad`, `Android phone`, `Android tablet`): iPhones do not send a model, Chrome on Android hides it, and iPadOS Safari sends a Mac user agent. A second phone of the same kind becomes `iPhone 2`. The host renames it with the `rename` command.

A browser without a cookie can ask to join instead of scanning: the page is public (the API is not), `POST /api/access` makes an access request with a 4 digit code and a cookie, the host sees it as a `pending` device with that code, and `approve` or `decline` answers it. Requests expire after two minutes (swept with the invite refresh) and at most three wait at a time, so a stranger on the network cannot flood the Mac. An approved request becomes a device with the cookie it already holds.

A device is online while it has an open `/api/events` stream and for 5 seconds after the last one closes (`adapter/phone-presence.ts`), so a phone that reloads or briefly backgrounds the tab does not flicker. Every change goes to the host as `devices-changed` with the whole list. `forget` deletes the device and closes its streams, so its cookie stops working at once.

`/view` sets the type from the allowlist with `nosniff`, so an offered HTML or SVG file never renders under skiff's origin.

While a chunk `PATCH`, a download or a `/view` is open, and for 30 seconds after the last one, the server keeps the Mac from idle sleep (`common/http/track-activity.ts` feeding `common/power/keep-awake.ts`). The 30 seconds bridge the gaps between chunks and retries. Closing the lid still sleeps the Mac.

A download whose socket has sent nothing between two checks two minutes apart is destroyed (`common/http/close-when-stalled.ts`), so a browser that blocks or abandons a download without closing the connection does not keep the file open. It watches `bytesWritten` instead of using `setTimeout` on the socket because the Bun binary ignores socket timeouts.

## Uploads

Uploads stream straight to disk, never into memory.

- `POST /api/uploads` opens or resumes a session keyed by name, size, modification time and purpose, and returns `{ id, offset }`. It answers `507` with both sizes in the message when the receive folder's volume has less free space (`statfs`) than the bytes still missing, so a full disk fails at the start instead of near the end. APFS purgeable space does not count as free here.
- Each `PATCH /api/uploads/:id` carries `upload-offset`, `content-length` and a CRC32 `upload-checksum` (8 hex digits) and is written at that offset into a hidden `.skiff-<id>.part` in the receive folder.
- Chunks may arrive in any order (the phone keeps up to four in flight across files, at most 16 MiB in total). The session records received byte ranges (`model/byte-ranges.ts`). A chunk it already has is acknowledged without writing. A chunk overlapping received or in-flight bytes gets `409`, a damaged chunk `422` (its range is not recorded), bytes past the end `413`. Every rejection returns the contiguous offset to resume from.
- The last chunk publishes the part under a free name with an exclusive placeholder and an atomic rename. The part is synced to disk before the rename and the folder after it, so a crash right after the phone sees "saved" cannot leave a renamed file with missing bytes. Node turns that sync into `F_FULLFSYNC` on macOS (about 5 ms for 4 MB, 50 ms for 1 GB on this Mac); the Bun binary issues a plain `fsync` (under 1 ms). With purpose `clipboard`, the image also goes onto the Mac clipboard.
- `DELETE` cancels. Sessions idle for an hour are removed.
- Sessions survive a restart of skiff. `adapter/fs-upload-store.ts` keeps them in memory and checkpoints each changed one to a hidden `.skiff-<id>.json` next to its part at most every 5 seconds and on shutdown: it takes the session, syncs the part, then writes the journal through a temporary file and a rename. A journal therefore never claims bytes that are not on disk; a crash loses at most the last few seconds of progress, which the phone sends again. On start, `restore` brings back every session whose journal parses, whose part exists and that has been idle less than an hour, and deletes every other `.skiff-*` file. It finishes before the server listens, so the first `POST` already finds the old session by its fingerprint. File names are in `adapter/part-files.ts`.

## Host screen

The Mac side runs as a web page, `host.html`, that the CLI opens in the browser (`--no-open` turns that off) and the menu bar app shows in its popover. At start the server makes a host token and builds `http://127.0.0.1[:port]/host.html#t=<token>` (`ready.hostUrl`). The page trades the token from the fragment for an `HttpOnly`, `SameSite=Strict` `skiff-host` cookie at `POST /api/host/session`, so the token never reaches a log or the history. `domain/host/adapter/host-routes.ts` refuses `/host.html` and every `/api/host/*` route with `403` unless the socket's remote address is loopback, and every API route but the session one also needs the cookie. It checks the socket, not the `Host` header, so a phone can never get in, whatever it sends. A phone's `skiff` cookie does not open it either.

| Route                     | Purpose                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `GET /api/host/state`     | The current `HostState`: invite, devices, outbox, uploads in progress, the last 20 finished transfers              |
| `GET /api/host/events`    | `HostEvent`s over SSE, the same lines `--control` writes to stdout                                                 |
| `POST /api/host/commands` | One `HostCommand`, the same as a stdin line; `400` with the error's message when it fails                          |
| `POST /api/host/staging`  | A file body with `x-file-name` and an optional `x-target`: copied into the state folder's `staging/`, then offered |
| `GET /api/host/qr.svg`    | The current invite as a QR code                                                                                    |

`HostStateStore` folds every host event with `reduceHostState` from `@skiff/contract`, the same reducer the page uses on the state it fetched plus the events that follow, so a page opened late or reloaded shows the same thing as one open from the start. A browser cannot tell the server where a dropped file lives, so the page uploads it to `staging/`, which is emptied when the server starts and stops; paths from the CLI and the menu bar app are offered in place. `reveal` opens Finder on a file in the receive folder and refuses any other name.

## Host events

Events for the Mac side (`ready`, `invite`, transfers, upload progress, errors) go through one `HostEvent` stream (`packages/contract/src/host.ts`). The terminal reporter prints them with a QR code; `--control` writes them as JSON lines for the menu bar app, which sends `HostCommand` lines (`offer` with an optional `target` device, `withdraw`, `approve`, `decline`, `forget`, `rename`, `reveal`) on stdin. In control mode the server exits when stdin closes, so it never outlives the app.

## Remote mode

Remote mode lets a phone on another network reach the Mac through WebRTC. The protocol is in `packages/remote/AGENTS.md`. It is on only when both `--signal` and `--remote-page` are given; without them skiff connects to no external server. Phase 1 sets up an authenticated channel and nothing more: the tunnel that carries the API comes in phase 2.

- `app/remote.ts` starts it after the server listens. Anything that fails on the way (WebRTC cannot load, `remote.json` cannot be read, a broken host secret) is reported as an `error` host event and leaves remote mode off; the LAN keeps working. WebRTC is `node-datachannel/polyfill`, loaded with a dynamic import and kept external in the bundle, so a missing addon turns off remote mode only.
- The first connection to the signaling server runs in the background, so a server that is down or never answers does not hold up the start. A failed attempt is reported as an `error` host event; a failed or dropped connection is tried again after 1, 2, 4, 8, 15 and then every 30 seconds, and the count resets once connected.
- While remote mode is on, the `invite` event carries `remoteUrl`, the remote page with `hostId` and the current invite token in the fragment, and the terminal prints it on one line as `From another network: <url>`.
- `remote.json` in the state folder holds the host secret and one remote key per remembered phone. It is written through a temporary file and a rename with mode 600 (the folder 700). A missing file means the first run: a new host secret is made and saved at once. A file that is not JSON of the right shape is replaced the same way, which gives the Mac a new `hostId`. Any other read error (no permission, a folder in its place) leaves the file alone and remote mode off. Keys of devices that were forgotten are dropped when remote mode starts (`PruneRemoteKeys`).
- A phone's first sealed message names a `keyId`. `adapter/key-matcher.ts` compares it with the keys derived from the current invite token and from each remote key, and caches the derivations while those secrets stay current. A phone with no match is ignored; every phone is dropped from the signaling room once its handshake and greeting end, whatever the outcome. The Mac remembers the last 256 finished peer numbers (the room never reuses one) and ignores envelopes that still arrive for them, so a trailing ICE candidate cannot start a second handshake.
- After the handshake the Mac waits 10 seconds for `hello`. With the invite token, `GreetPhone` registers the phone through `RedeemInvite` (the token is used up as with `GET /join`) and answers `welcome` with a new remote key and the device secret. With a remote key, the `hello` must carry the device secret of that same device (`AuthorizeRequest`). Anything else closes the channel.
- In phase 1 the channel answers only `ping` with `pong` (same payload), and the Mac closes it after 60 seconds without a frame. The remote page pings every 5 seconds and treats 15 seconds without a `pong` as disconnected (`packages/remote/AGENTS.md`).
- Stopping skiff closes the signaling socket, every handshake and channel, and waits for `remote.json` to be written.

## Tests

- `test/unit/<path>` mirrors `src/<path>`.
- `test/e2e/*.e2e-spec.ts` start the server on a free port and talk real HTTP. `upload.e2e-spec.ts` covers resume, reordering and every rejection; `server-process.e2e-spec.ts` drives the built server over HTTP and stdin, and runs against the compiled binary when `SKIFF_BINARY` is set (CI does this).
- `test/support/upload-client.ts` is a minimal client for the upload protocol, separate from the phone's.
- `test/support/signal-relay.ts` runs `SignalRoom` from `@skiff/remote` on a local `ws` server; `remote.e2e-spec.ts` joins the Mac through it with `joinHost` and `node-datachannel/polyfill`, and checks that the LAN keeps working when the signaling server is down, silent or `remote.json` is broken.
