# AGENTS.md

A tool for sending files and text between a laptop and a phone on the same Wi-Fi or hotspot. Run `skiff` on the laptop (or the menu bar app) and a QR code appears; the phone scans it and opens a browser page to upload and download, with no app to install. Nothing goes over the internet. Remote mode, which is off unless skiff is started with `--signal` and `--remote-page`, uses a signaling server only to set up an encrypted WebRTC connection between the phone and the Mac.

## Map

| Path                | Responsibility                                                                                                                | When working there          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `apps/server`       | CLI and HTTP server (Fastify) on the Mac: share address, invite, session, transfer with resumable uploads, clipboard          | `apps/server/AGENTS.md`     |
| `apps/web`          | The phone's page, plain TypeScript built by Vite into static files that the server serves; `remote.html` joins over WebRTC    | `apps/web/AGENTS.md`        |
| `apps/mac`          | Swift menu bar app. Runs the server, compiled into one Bun executable, in `--control` mode; signing and notarization          | `apps/mac/AGENTS.md`        |
| `apps/signal`       | Cloudflare Worker that relays sealed WebRTC handshakes for remote mode, one Durable Object per Mac                            | `apps/signal/AGENTS.md`     |
| `packages/contract` | Routes, zod schemas, types, CRC32 and host protocol fixtures shared by server, web and Mac. Knows nothing about the apps      |                             |
| `packages/remote`   | Remote mode protocol shared by server, web and signal: key derivation, sealing, frames, handshake, signaling room and clients | `packages/remote/AGENTS.md` |

One upload: the phone page reads a file in 8 MB chunks and sends them with CRC32 checksums to `/api/uploads/:id`; the server writes each at its offset into a part file and renames it into the receive folder when the ranges cover the file. The server reports progress as `HostEvent`s, which the terminal prints and the menu bar app reads as JSON lines.

`docs/` (engineering notes, benchmarks, design mockups) and `scripts/` (device measurement helpers) are kept locally and ignored by git.

## Commands

```bash
pnpm install
pnpm verify   # prettier --check, lint, typecheck, test, build
pnpm build && pnpm start -- ~/Movies/a.mov   # start and offer the given files to the phone
```

## Rules

- No comments in code. Let names and structure carry the intent; put explanations in the AGENTS.md of that folder or the PR.
- `eslint.config.mjs` enforces the dependency boundaries of the server and web (see their AGENTS.md) and clean code on `apps/**` and `packages/**`: typescript-eslint `strictTypeChecked` and `stylisticTypeChecked`, sonarjs `recommended` with cognitive complexity 10, cyclomatic complexity 8, functions up to 40 lines, at most 3 parameters (pass an object instead), nesting depth 3, no nested ternaries, no parameter reassignment, `import-x/no-cycle`, a fixed import order, selected unicorn rules, and `local/no-comments`. Tests relax only length, parameter and nesting limits.
- Three sonarjs security-hotspot rules are off on purpose: `no-hardcoded-ip` (private IP ranges are the domain of `network`), `no-clear-text-protocols` (the phone talks plain HTTP on the local network by design) and `publicly-writable-directories` (tests use `/tmp` paths as data). Do not disable other rules; change the code instead.
- File names are kebab-case, and files stay under 500 lines (tests excluded).
- ESM. Relative imports in the server and packages end with `.js`. The web app omits extensions because Vite resolves them.
- Tests live in each package's `test/` and mirror the source path: `apps/server/src/<path>` goes to `apps/server/test/unit/<path>`.
- Dependency versions shared by several packages go in the `catalog:` of `pnpm-workspace.yaml`.
- `packages/contract/fixtures/*.jsonl` hold one line per `HostEvent` and `HostCommand`. The contract tests fail when a type has no line, and the Swift fixture tests decode and encode the same lines, so a protocol change updates the fixtures and both sides together.
- Never commit to `main` directly (pre-commit hook). Work on a branch and open a PR. Commit messages follow Conventional Commits (commit-msg hook).
- CI runs on GitHub Actions: `ci.yml` (Ubuntu, everything except `apps/mac`, plus the process e2e test against the compiled Bun binary) on every PR, and `mac.yml` (macOS, Swift build, lint and tests) only when `apps/mac` or the fixtures change.
