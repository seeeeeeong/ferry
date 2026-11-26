# apps/web

The page the phone opens. Plain TypeScript and DOM, no framework, built by Vite into static files that the server serves from its web root. Two pages: `index.html` (send, receive, text) and `bench.html` (speed test, served only with `--bench`).

## Commands

```bash
pnpm --filter @ferry/web test    # vitest, test/ mirrors src/
pnpm --filter @ferry/web build   # dist/ with both pages
```

There is no dev server of its own. Build it and run the server (`pnpm build && pnpm start` from the root), then open the invite on a phone or with the printed URL.

## Layout

| Path              | Responsibility                                                                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`     | Entry of `index.html`: mounts the features, wires them to `api/` and subscribes to server events                                                                                                                          |
| `src/bench.ts`    | Entry of `bench.html`: mounts `features/bench`                                                                                                                                                                            |
| `src/api/`        | Talks to the server. `http-client.ts` (JSON calls and `HttpError`), `server-events.ts` (SSE with reconnect and the `connecting`, `online`, `offline`, `expired` states), `upload-client.ts`, `bench-client.ts`            |
| `src/features/`   | One folder per screen section: `upload` (choose files, progress, speed, time left), `inbox` (files the Mac offers, with **Open** for types `viewableType` allows), `text` (text both ways, image paste), `bench`          |
| `src/components/` | DOM pieces shared by features: `connection-badge.ts`, `file-row.ts` (colored type tile, name, size), `progress-dial.ts` (the round picker that doubles as the upload progress ring), `icons.ts` (inline SVG)              |
| `src/lib/`        | Plain helpers with no knowledge of the page: `dom.ts` (`el`, `section`), durations, error text, file badges and kinds, progress ratios, `SpeedMeter`                                                                      |
| `src/styles.css`  | Design tokens and styles in the Glass look: translucent `--glass` cards over a blurred `--wall-*` background, file kinds colored by `--kind-*`. `apps/mac/Sources/FerryUI/Common/Tokens.swift` mirrors the tokens by name |

Imports go one way: entries use everything, features use `api/`, `components/` and `lib/`, `components/` use `api/` types and `lib/`, and `lib/` uses nothing of the page. Features never import each other. `eslint.config.mjs` enforces this; a new feature folder must be added to `WEB_FEATURES` there.

## Upload client

`api/upload-client.ts` implements the phone side of the resumable upload described in `apps/server/AGENTS.md`. It cuts the file into 8 MB chunks, keeps two in flight over `XMLHttpRequest` (for upload progress), checksums each with the slicing-by-8 CRC32 from `@ferry/contract`, and resends a chunk that hit a dropped connection, a `409` or a `422` after 1, 2, 4, 8, 8 and 8 seconds. Any other status fails the upload. The wait resets after each accepted chunk; after six failures in a row the upload stops, and picking the same file again resumes from the offset `POST /api/uploads` returns. When a chunk fails for good, the other one in flight is aborted, and a cancelled upload sends nothing more and deletes the session. `test/api/upload-client.spec.ts` covers all of this against `test/support/fake-upload-server.ts`, a fake `fetch` and `XMLHttpRequest` that speak the protocol and can hold chunks to control their order. The checksum must stay fast: the byte-at-a-time version capped real uploads on a phone (see `docs/engineering-notes.md`).

Image paste in the text box uploads the image with purpose `clipboard`, so it lands on the Mac clipboard as well as in the receive folder.

## Rules

- The web app omits import extensions because Vite resolves them; the server and packages use `.js`.
- Browser support is current Safari on iOS and current Samsung Internet and Chrome on Android. Test new browser APIs on a phone before relying on them.
