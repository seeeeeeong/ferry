# apps/web

The page the phone opens. Plain TypeScript and DOM, no framework, built by Vite into static files that the server serves from its web root. Two pages: `index.html` (send, receive, text) and `bench.html` (speed test, served only with `--bench`).

## Commands

```bash
pnpm --filter @ferry/web test    # vitest, test/ mirrors src/
pnpm --filter @ferry/web build   # dist/ with both pages
```

There is no dev server of its own. Build it and run the server (`pnpm build && pnpm start` from the root), then open the invite on a phone or with the printed URL.

## Layout

| Path              | Responsibility                                                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`     | Entry of `index.html`: mounts the features, wires them to `api/` and subscribes to server events                                                                                                                                                                                    |
| `src/bench.ts`    | Entry of `bench.html`: mounts `features/bench`                                                                                                                                                                                                                                      |
| `src/api/`        | Talks to the server. `http-client.ts` (JSON calls and `HttpError`), `server-events.ts` (SSE with reconnect and the `connecting`, `online`, `offline`, `expired` states), `upload-client.ts` with `upload-queue.ts`, `file-transfer.ts` and `upload-transport.ts`, `bench-client.ts` |
| `src/features/`   | One folder per screen section: `access` (ask the Mac to let this phone in and wait for approval), `upload` (choose files, progress, speed, time left), `inbox` (files the Mac offers, with **Open** for types `viewableType` allows), `text` (text both ways, image paste), `bench` |
| `src/components/` | DOM pieces shared by features: `app-header.ts` (the wordmark and the connection pill), `file-row.ts` (colored type tile, name, size), `progress-dial.ts` (the round picker that doubles as the upload progress ring), `icons.ts` (inline SVG)                                       |
| `src/lib/`        | Plain helpers with no knowledge of the page: `dom.ts` (`el`, `section`), durations, error text, file badges and kinds, progress ratios, `SpeedMeter`, `ByteBudget`                                                                                                                  |
| `src/styles.css`  | Design tokens and styles in the Glass look: translucent `--glass` cards over a blurred `--wall-*` background, file kinds colored by `--kind-*`. `apps/mac/Sources/FerryUI/Common/Tokens.swift` mirrors the tokens by name                                                           |

Imports go one way: entries use everything, features use `api/`, `components/` and `lib/`, `components/` use `api/` types and `lib/`, and `lib/` uses nothing of the page. Features never import each other. `eslint.config.mjs` enforces this; a new feature folder must be added to `WEB_FEATURES` there.

## Upload client

`api/upload-client.ts` implements the phone side of the resumable upload described in `apps/server/AGENTS.md`. `uploadFiles` and `uploadFile` hand the picked files to `api/upload-queue.ts`, which runs four workers over one queue of chunks across all files, in the order they were picked. A worker opens a file's session with `POST /api/uploads` the first time it reaches that file (`api/file-transfer.ts` shares the request, so it is sent once), so many small files overlap their round trips instead of waiting for each other. Before reading a chunk a worker takes its size from a 16 MiB `ByteBudget` (`lib/byte-budget.ts`, granted in arrival order), which bounds the memory held by chunks in flight: a large file keeps two 8 MB chunks in flight as before, while four photos of a few MB go at once. Four workers leave two of the browser's six HTTP/1.1 connections per host for server events and other requests.

Each chunk is checksummed with the slicing-by-8 CRC32 from `@ferry/contract` and sent over `XMLHttpRequest` (for upload progress) by `api/upload-transport.ts`. A chunk that hit a dropped connection, a `409` or a `422` is resent after 1, 2, 4, 8, 8 and 8 seconds; the wait is counted per file and resets after each accepted chunk of that file, and after six failures in a row the whole batch stops. Any other status fails the batch at once. A failure aborts the other chunks in flight, and the call settles only after every worker has stopped. A cancelled batch sends nothing more and deletes the sessions of files that were not saved yet. Picking the same files again resumes each from the offset `POST /api/uploads` returns. Saved files come back in the order they were picked. `test/api/upload-client.spec.ts` covers all of this against `test/support/fake-upload-server.ts`, a fake `fetch` and `XMLHttpRequest` that open one session per `POST`, speak the protocol and can hold chunks to control their order. The checksum must stay fast: the byte-at-a-time version capped real uploads on a phone.

On load the page asks `GET /api/access`. Anything but `approved` shows `features/access` instead of the app: ask to connect, show the 4 digit code while the Mac decides, and reload once approved. An approved page on an IP address then tries to move to `ferry.local` (`api/access-client.ts`: a 1.5 second `no-cors` ping, then `POST /api/handoff`); if the ping fails it stays where it is. When the event stream reports the cookie expired (the Mac forgot this phone), the page reloads into the access screen.

`features/upload/unfinished-list.ts` shows the files the Mac still holds part of (`GET /api/uploads`), fetched when the page opens and after every upload, with a line saying to pick the same file again. The page itself remembers nothing, so after ferry restarts and the phone scans the new code, this list is how the person learns that a file can continue.

The header is the word ferry and nothing else while connected. It is set in Ferry Wordmark, Nunito Black cut down to the four letters of "ferry" (`assets/fonts`, 1.1 KB, inlined into the CSS by Vite so the page needs no font server; the SIL OFL licence travels in the font's name table and in `OFL.txt`). While the event stream is online a blue to teal gradient flows through the letters every 6 seconds; while connecting it holds still; offline or expired it turns grey and a pill says Reconnecting or Scan the QR again. Reduced motion stops the flow.

Image paste in the text box uploads the image with purpose `clipboard`, so it lands on the Mac clipboard as well as in the receive folder.

## Rules

- The web app omits import extensions because Vite resolves them; the server and packages use `.js`.
- Browser support is current Safari on iOS and current Samsung Internet and Chrome on Android. Test new browser APIs on a phone before relying on them.
