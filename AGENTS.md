# AGENTS.md

A tool for sending files and text between a laptop and a phone on the same Wi-Fi or hotspot. Run `ferry` on the laptop and a QR code appears in the terminal; the phone scans it and opens a browser page to upload and download, with no app to install. Nothing goes over the internet.

## Map

| Path                | Responsibility                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `apps/server`       | Node CLI and HTTP server (Fastify) running on the Mac: sessions, share address, invite QR, transfer, clipboard       |
| `apps/web`          | The phone's browser page. Built by Vite into static files that the server serves                                     |
| `packages/contract` | Routes, zod schemas and types shared by server and web. Knows nothing about the apps                                 |
| `apps/mac`          | Swift menu bar app. Runs the server, compiled into one Bun executable, in `--control` mode; see `apps/mac/README.md` |

## Server layout

The root of `apps/server/src` holds only the composition root `main.ts`, `common/` and `domain/`.

- `common/`: shared code that knows nothing about the domain (CLI arguments, config, HTTP server, event stream).
- `domain/<feature>/`: `model/` (pure types and policies), `port/` (interfaces), `usecase/`, `adapter/` (Fastify routes, files, OS, external commands).
- Events for the Mac side (`ready`, `invite`, transfers, errors) go through one `HostEvent` stream (`packages/contract/src/host.ts`). The terminal reporter prints them with a QR code; `--control` writes them as JSON lines for the menu bar app, which sends `HostCommand` lines (`offer`, `withdraw`) on stdin. In control mode the server exits when stdin closes, so it never outlives the app.
- Dependencies point inward. A model knows only models of its feature, a port knows only models, a use case knows models, ports and other features' use cases. An adapter never imports another feature's adapter. `main.ts` is the only place that picks implementations.

## Commands

```bash
pnpm install
pnpm verify   # prettier --check, lint, typecheck, test, build
pnpm build && pnpm start -- ~/Movies/a.mov   # start and offer the given files to the phone
```

## Rules

- No comments in code. Let names and structure carry the intent; put explanations in this file or the PR.
- `eslint.config.mjs` enforces the boundaries. Breaking the dependency direction above fails lint.
- `eslint.config.mjs` also enforces clean code on `apps/**` and `packages/**`: typescript-eslint `strictTypeChecked` and `stylisticTypeChecked`, sonarjs `recommended` with cognitive complexity 10, cyclomatic complexity 8, functions up to 40 lines, at most 3 parameters (pass an object instead), nesting depth 3, no nested ternaries, no parameter reassignment, `import-x/no-cycle`, a fixed import order, selected unicorn rules, and `local/no-comments`. Tests relax only length, parameter and nesting limits.
- Three sonarjs security-hotspot rules are off on purpose: `no-hardcoded-ip` (private IP ranges are the domain of `network`), `no-clear-text-protocols` (the phone talks plain HTTP on the local network by design) and `publicly-writable-directories` (tests use `/tmp` paths as data). Do not disable other rules; change the code instead.
- File names are kebab-case, and files stay under 500 lines (tests excluded).
- ESM. Relative imports in the server and packages end with `.js`. The web app omits extensions because Vite resolves them.
- Tests live in each package's `test/` and mirror the source path: `apps/server/src/<path>` goes to `apps/server/test/unit/<path>`. Tests over real HTTP are `apps/server/test/e2e/*.e2e-spec.ts`.
- Dependency versions shared by several packages go in the `catalog:` of `pnpm-workspace.yaml`.
- Never commit to `main` directly (pre-commit hook). Work on a branch and open a PR. Commit messages follow Conventional Commits (commit-msg hook).
- Swift code in `apps/mac` follows the same architecture with SwiftPM targets: `FerryCore` (models, ports, use cases; Foundation only), `FerryAdapter` (ports implemented with system frameworks), `FerryUI` (view models and SwiftUI), and the `Ferry` executable whose `AppComposition` is the only place that picks adapters. `swift format lint --strict` checks formatting and `swiftlint lint --strict` (`.swiftlint.yml`) checks the same limits as TypeScript: functions up to 40 lines, cyclomatic complexity 8 (enum switches excluded), at most 4 parameters (group the rest in a struct), no force unwrapping, no comments, and the import rules between targets. Design tokens in `FerryUI/Common/Tokens.swift` mirror `apps/web/src/styles.css` by name.
- `packages/contract/fixtures/*.jsonl` hold one line per `HostEvent` and `HostCommand`. The contract tests fail when a type has no line, and the Swift `HostProtocolFixtureTests` decode every event line and encode every command to the same JSON, so a protocol change must update the fixtures and both sides together.
- CI runs on GitHub Actions: `ci.yml` (Ubuntu, everything except `apps/mac`) on every PR, and `mac.yml` (macOS, Swift build, lint and tests) only when `apps/mac` or the fixtures change.
- Uploads stream straight to disk, never into memory. They are resumable: `POST /api/uploads` opens or resumes a session keyed by name, size and modification time; each `PATCH /api/uploads/:id` carries `upload-offset`, `content-length` and a CRC32 `upload-checksum` and is written at that offset into a hidden `.ferry-<id>.part` file in the receive folder. Chunks may arrive in any order (the phone keeps two in flight); the session records received byte ranges, a chunk it already has is acknowledged without writing, a chunk overlapping received or in-flight bytes gets `409`, a damaged chunk `422` (its range is not recorded), bytes past the end `413`, and every rejection returns the contiguous offset to resume from. The last chunk publishes the part under a free name with an exclusive placeholder and an atomic rename. `DELETE` cancels; sessions idle for an hour and leftover parts from earlier runs are removed. Every page and `/api` route goes through the session check, with no exception for loopback. `common/http/request-guard.ts` rejects non-literal `Host` names (DNS rebinding) and cross-origin state-changing requests before any route runs.
