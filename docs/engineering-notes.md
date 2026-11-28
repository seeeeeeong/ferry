# Engineering notes

Five problems found and fixed in ferry, each with how it was found, what changed and the evidence. Pull request numbers refer to `seeeeeeong/ferry`.

## 1. Two holes in "trust the Mac itself"

**Starting point.** The server let any request from `127.0.0.1` skip the session check, so the menu bar app and a browser on the Mac would just work. Nothing checked the `Origin` or `Host` headers.

**Hypothesis.** Every website open in the Mac's browser also talks from `127.0.0.1`. A `multipart/form-data` POST is a CORS "simple request", so the browser sends it without a preflight; the attacker cannot read the answer, but the file still lands. With DNS rebinding, an attacker's domain can resolve to `127.0.0.1`; the browser then treats the server as same-origin and lets the page read responses.

**Reproduction (before the fix).**

| Attack            | How                                                                                        | Result                                  |
| ----------------- | ------------------------------------------------------------------------------------------ | --------------------------------------- |
| Cross-site upload | A page on another origin sent a no-cors multipart POST to the server's port in Chromium    | The file appeared in the receive folder |
| DNS rebinding     | Opened `http://attacker.localhost:<port>/api/clipboard` as a stand-in for a rebound domain | The Mac's clipboard came back           |

**Fix (#13).** The menu bar app talks to the server over stdin, so loopback trust was not needed at all: every request now needs the invite cookie (`HttpOnly`, `SameSite=Strict`). A request guard in front of every route accepts only IP literals and `localhost` as `Host`, so a rebound name gets `403`, and rejects state-changing requests whose `Origin` differs from `Host`.

**Evidence.** Unit tests for the host and origin rules, end-to-end tests for each attack, and the same two attacks re-run in Chromium against the rebuilt server: zero files written, `403` for the rebound host. Plain HTTP on the LAN remains a documented limit, because a LAN address cannot get a certificate the phone trusts.

## 2. Measuring the upload path until the real bottleneck showed

**Starting point.** Uploads were resumable: 8 MB chunks, each with a CRC32 checksum, written at their offset into a part file (#16). Downloads were plain `sendFile`.

**Tooling (#15).** `--bench` adds a discard-only upload endpoint and a zero-filled download endpoint, so the radio can be measured without disk or parsing, and appends every probe and every real transfer to a CSV with throughput and peak memory. Loopback runs showed memory flat at 150 to 194 MB from 64 MB to 4 GB, so streaming to disk works.

**Rounds on a Galaxy phone's own hotspot** (1 GB random file; every uploaded copy matched the original's SHA-256):

| Round | Change                        | Real 1 GB upload | What it showed                                                                                                                                            |
| ----- | ----------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Baseline, one chunk at a time | 18.6 s, 429 Mbps | A single chunk crossed the air at about 700 Mbps, but the wire was busy only 68% of the time: each chunk waited for the Mac's answer before the next left |
| 2     | Two chunks in flight (#24)    | 20.8 s, 384 Mbps | The upload probe rose by a third to 630 Mbps, yet the real upload got slower                                                                              |
| 3     | Slicing-by-8 CRC32 (#25)      | 12.8 s, 627 Mbps | Real upload matched the probe and the 1 GB download (12.1 s, 662 Mbps)                                                                                    |

**Reasoning between rounds 2 and 3.** The probe and the real upload differ only in reading the file slice and computing CRC32 on the page's main thread. The byte-at-a-time CRC32 ran at 180 MB/s in Node and 126 MB/s in desktop Chrome, so on the phone it plausibly capped uploads near the observed 50 MB/s, and a second chunk in flight could not help a single-threaded computation. Slicing-by-8 with indexed reads reached 1,880 MB/s in Node and 389 MB/s on the phone itself (measured with the speed page's checksum button), five times the network rate. Results stay identical to zlib's CRC32.

**Protocol change behind round 2.** Accepting chunks in any order meant replacing the session's single offset with a set of received byte ranges: a chunk already covered is acknowledged without writing, so retries are idempotent; a chunk overlapping received or in-flight bytes gets `409`; the upload finishes when the ranges cover the file and nothing is in flight; the resume point is the contiguous prefix.

**Also found on the phone.** The first upload probe built a 256 MB in-memory Blob and failed on Samsung Internet with "Failed to fetch" while the server recorded nothing; probes now reuse one 8 MB buffer like real uploads (#23). A 1 GB upload survived a locked screen and resumed to an identical file.

## 3. Halving the app

The menu bar app bundled the 120 MB `node` binary to run a 1.4 MB server bundle, so the app weighed 117 MB. A Node single executable embeds the same binary and cannot be smaller. `bun build --compile` produced a 60 MB executable. Before switching, the process end-to-end test was rewritten to drive the server over HTTP and stdin (invite, download, resumable upload, session check, shutdown on stdin close) and run against Node and the Bun binary in CI. One difference surfaced: Bun reports `maxRSS` in bytes, not KiB. After the switch (#30) the app is 61 MB, and it still restarts a killed server and stops it when the app quits.

## 4. A PDF that would not download

**Starting point.** A PDF sent from the Mac to a Galaxy phone never arrived. Two symptoms: right after scanning the QR code the page said "Not connected" until the address was entered again, and tapping the file showed "Starting download..." and then nothing, with no entry in the download history.

**First symptom.** A logging proxy showed `/` arriving without the session cookie. The camera app opens the invite, and a `SameSite=Strict` cookie is not sent on the redirect of a navigation started outside the browser. The cookie became `Lax`; cross-site writes are still refused by the `Origin` check (#34).

**Second symptom, first hypothesis.** Desktop Chromium blocks downloads over plain HTTP by file type: media and text pass, documents, archives and executables are dropped, and passing a self-signed HTTPS warning lifts the block. That predicted HTTPS as the fix, so the phone was tested before building it. A throwaway server logged every request and whether the body was sent in full:

| Case on Samsung Internet 30                       | Result     |
| ------------------------------------------------- | ---------- |
| zip, docx, heic, mp4 over HTTP                    | Downloaded |
| Anything named `.pdf`, over HTTP or HTTPS         | Dropped    |
| Random bytes named `.pdf`; a 193-byte valid PDF   | Dropped    |
| The same PDF renamed `.bin`                       | Downloaded |
| A PDF from w3.org, a trusted HTTPS site           | Dropped    |
| The PDF served `inline`, then saved in the viewer | Saved      |

Every file the test server sent was sent in full, including the dropped ones, so the browser discarded it after receiving it, by extension alone and on any site. The desktop result did not carry over to the phone, and HTTPS would not have helped. Chrome on the same phone also failed on the PDF over HTTPS; the server log showed the download being re-fetched by a component that rejected the self-signed certificate the user had accepted.

**Fix.** Files a browser can show (PDF, common pictures, video, audio, plain text) get an **Open** button that serves them `inline` from `/api/outbox/:id/view` (#35). The type comes from an allowlist in `@ferry/contract`, never from sniffing, with `X-Content-Type-Options: nosniff`, so an offered HTML or SVG file cannot run script under ferry's origin; those get `415`.

**Also found.** A blocked download left the connection open without reading, so the server held the file open. `closeWhenStalled` now destroys a download whose socket wrote nothing between two checks two minutes apart. The first version used `setTimeout` on the response, which works in Node, but a probe showed the Bun binary never fires socket timeouts, so it watches `bytesWritten` instead; a stalled 64 MB download against the binary released its file descriptor at the second check (#34).

## 5. What a long transfer could lose

Once large files filled the link, the remaining risks were about losing a transfer rather than slowing it. A 100 GB upload at the measured 630 Mbps takes about 21 minutes, long enough for each of these to happen.

| Risk                                     | Before                                                             | Now                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Power loss right after "saved"           | Rename without sync: the name could exist with missing bytes       | Part synced before the rename, folder after it (#46). 5 ms per 4 MB photo and 50 ms per 1 GB with Node's `F_FULLFSYNC`   |
| Disk fills up                            | Failed at the first `ENOSPC`, possibly minutes in                  | `507` at `POST /api/uploads` with both sizes, before any byte is written (#47)                                           |
| Mac idles into sleep                     | Nothing held it awake                                              | `caffeinate -i -w <pid>` while a transfer request is open and 30 s after (#48)                                           |
| ferry restarts (app quit, update, crash) | Sessions lived in memory and the start-up sweep deleted every part | Sessions checkpointed next to their parts and restored on start; picking the same file resumes from the journaled offset |

The checkpoint order is what makes the journal safe to trust: take the session, sync its part, then write the journal through a rename. Any range in a journal was written before the sync, so a crash can make the journal older than the part but never newer. The cost is one sync per active upload every 5 seconds.

Still open: the phone pauses an upload when its screen turns off, because a Wake Lock needs HTTPS, and closing the lid sleeps the Mac whatever ferry asks.
