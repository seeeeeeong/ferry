# Benchmarks and device checks

How fast ferry moves files, where the time goes, and whether phones deliver the original bytes. Every number here comes from a run recorded with `--bench`; nothing is estimated.

## Run a measurement

From the menu bar app: Settings, turn on **Record speed measurements**. The app restarts its server with `--bench` and appends to `~/Library/Application Support/ferry/bench/<date>.csv`. Scan the QR code, open `/bench.html` on the phone, and turn the switch off when done.

From the terminal, for a CSV named after the network:

1. Build once: `pnpm build`.
2. Join the network under test and note the link: `scripts/bench/link-info.sh`.
3. Start ferry with a CSV named after the network:

   ```bash
   pnpm start -- --bench docs/benchmarks/runs/hotspot-5ghz.csv
   ```

4. Scan the QR code, then open `/bench.html` on the phone (same address, replace the path).
5. Run **Phone to Mac** and **Mac to phone** five times each at 256 MB.
6. Send the real test files the normal way (one 1 GB video, then 300 photos) in both directions. ferry records them as `file` rows in the same CSV.
7. Summarize every run:

   ```bash
   node scripts/bench/summarize.mjs docs/benchmarks/runs/*.csv
   ```

`probe` rows measure the network alone: uploads are discarded and downloads are generated zeros, so no disk is involved. Probe uploads go out as 8 MB requests from one reused buffer, two at a time, exactly like real uploads, so each upload probe shows up as several rows; a single 256 MB in-memory body failed on a Galaxy browser. `file` rows are real transfers. The gap between the two is what ferry itself costs. `peakRssMb` should stay flat whatever the file size; if it grows with the file, something buffers in memory.

## Matrix

| Network                                             | Link (PHY, channel, rate) | Phone to Mac probe | Phone to Mac 1 GB | Mac to phone probe | Mac to phone 1 GB | AirDrop 1 GB |
| --------------------------------------------------- | ------------------------- | ------------------ | ----------------- | ------------------ | ----------------- | ------------ |
| iPhone hotspot, Maximize Compatibility on (2.4 GHz) |                           |                    |                   |                    |                   |              |
| iPhone hotspot, Maximize Compatibility off (5 GHz)  |                           |                    |                   |                    |                   |              |
| iPhone USB tethering                                |                           |                    |                   |                    |                   |              |
| Galaxy hotspot                                      | not recorded              | 630 Mbps           | 12.8 s, 627 Mbps  | 710 Mbps           | 12.1 s, 662 Mbps  |              |
| Home Wi-Fi                                          |                           |                    |                   |                    |                   |              |

Time AirDrop from tapping the Mac to the file landing, accepting included.

## Device checks

Send each item from the phone to the Mac, then compare with the same item sent by AirDrop (iPhone) or by USB (Galaxy) as the reference:

```bash
scripts/bench/compare-originals.sh ~/Desktop/reference ~/Downloads
```

| Check                                                                                          | iPhone (Safari) | Galaxy (Samsung Internet)                                                                              | Galaxy (Chrome) |
| ---------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------ | --------------- |
| Photo picked from the photo library arrives identical (HEIC stays HEIC)                        |                 | Pass                                                                                                   |                 |
| Video picked from the photo library arrives identical (not recompressed)                       |                 | Pass                                                                                                   |                 |
| The same photo and video picked from the Files app arrive identical                            |                 | Pass                                                                                                   |                 |
| Korean file name survives both directions                                                      |                 | Pass                                                                                                   |                 |
| 20 files picked at once all arrive                                                             |                 | Pass                                                                                                   |                 |
| 100 photos picked at once all arrive (0.2.2 chunk queue)                                       |                 | Pass                                                                                                   |                 |
| Download from the Mac lands where the phone expects (Files, Download folder, gallery)          |                 | Pass                                                                                                   |                 |
| The QR code opens a working page from the camera app on the first try (no reload)              |                 | Pass (rechecked on 0.2.1 with the `SameSite=Lax` cookie)                                               |                 |
| Locking the screen mid-upload: what happens                                                    |                 | Resumed and finished, SHA-256 identical (1 GB)                                                         |                 |
| Mac firewall on: the phone can still connect                                                   |                 | Pass on 0.2.2 (ferry-server allowed once)                                                              |                 |
| Quit ferry mid-upload, relaunch, pick the same file: resumes                                   |                 | Not finished: the Mac journaled 201 of 1,000 MB on quit and restored it, the file was not picked again |                 |
| The Mac stays awake during a transfer (`caffeinate` while chunks arrive, gone with the server) |                 | Pass on 0.2.2                                                                                          |                 |
| Copy an image, long-press the Text box, Paste: the image lands on the Mac clipboard            |                 | Pass                                                                                                   |                 |
| Open a PDF from the Mac, then save it from the browser's viewer                                |                 | Pass                                                                                                   |                 |
| Turn the screen off mid-download: within 4 minutes the Mac closes the file (`lsof`)            |                 | Pass                                                                                                   |                 |

## Results

### Loopback baseline (no radio)

Measured on the Mac itself over `127.0.0.1` with curl on 2026-11-24 (Apple silicon MacBook, Node 24). It shows what ferry can push when the network is not the limit, and that memory does not grow with the transfer.

| Run                           | Size  | Throughput | Peak RSS |
| ----------------------------- | ----- | ---------- | -------- |
| Upload probe                  | 64 MB | 19.8 Gbps  | 150 MB   |
| Upload probe                  | 1 GB  | 16.7 Gbps  | 185 MB   |
| Download probe                | 4 GB  | 115 Gbps   | 194 MB   |
| Real multipart upload to disk | 2 GB  | 11.2 Gbps  | 194 MB   |

Wi-Fi tops out around 1 Gbps, so on a real link the radio, not ferry, should be the bottleneck.

#### Why the Galaxy download ran 7% under its probe

On the Galaxy hotspot the 1 GB file download reached 662 Mbps against 710 Mbps for the download probe. Both are timed the same way by the server, from the request to the last byte handed to the socket, so the gap is either the server reading a real file or something on the phone. On 2026-11-28 the same server served the same 1 GB random file and the 1 GB zero probe back to back over `127.0.0.1`, three rounds each, with `fetch` reading every byte:

| Server               | File download     | Zero probe        | Peak RSS      |
| -------------------- | ----------------- | ----------------- | ------------- |
| Node (`dist/`)       | 18.1 to 22.0 Gbps | 48.4 to 54.2 Gbps | 172 MB        |
| Bun binary (the app) | 23.1 to 24.6 Gbps | 52.5 to 56.8 Gbps | 106 to 122 MB |

Reading the file costs the server about half its loopback rate, but that rate is still more than 25 times the 0.66 Gbps the radio carried, so the server is not where the 7% goes. The remaining difference sits on the phone, which discards the probe in memory but hands the file to the browser's download manager to write to storage, or in run-to-run variance between a 256 MB probe and a 1 GB file. It was not chased further.

### Galaxy hotspot, Samsung Internet (2026-11-24)

A Galaxy Z Fold8 with Samsung Internet 30 (its user agent reports Android 10, a fixed value Chromium browsers send for privacy) and the Mac joined to the phone's own hotspot, a 1 GB random file, three rounds with a change between each. Every uploaded copy matched the original's SHA-256. Raw rows are in `runs/galaxy-1-baseline.csv` to `runs/galaxy-3-fast-crc.csv`.

| Round | Change                             | Upload probe 256 MB    | Real 1 GB upload | Download 1 GB    |
| ----- | ---------------------------------- | ---------------------- | ---------------- | ---------------- |
| 1     | Baseline: one 8 MB chunk at a time | 472 to 479 Mbps        | 18.6 s, 429 Mbps | 12.1 s, 662 Mbps |
| 2     | Two chunks in flight (PR #24)      | 630 Mbps (median of 5) | 20.8 s, 384 Mbps |                  |
| 3     | Slicing-by-8 CRC32 (PR #25)        |                        | 12.8 s, 627 Mbps |                  |

What each round showed:

1. A single 8 MB chunk crossed the air at about 700 Mbps, but sequential chunks spent only 68% of the time on the wire: each chunk waited for the Mac's answer before the next left.
2. Keeping two chunks in flight lifted the probe by a third, yet the real upload got slower. The only extra work in a real upload is reading the slice and computing CRC32 on the main thread, and the byte-at-a-time CRC32 ran at 126 MB/s even in desktop Chrome.
3. Slicing-by-8 CRC32 measured 389 MB/s (3,115 Mbps) on the phone itself, about five times the network rate. The real upload then matched the probe and the download: 31% less time than round 1.

Peak server memory stayed between 94 and 154 MB in every round.

### Galaxy hotspot, many small files (2026-11-28)

The same phone and hotspot, measuring the chunk queue of PR #44 against the page before it. The link read 802.11ax, channel 161 (5 GHz, 80 MHz), transmit rate 864 Mbps, signal -49 dBm, yet carried only about 200 Mbps that day against 630 Mbps on 2026-11-24, so compare the rounds with each other, not with the table above. Test files are 12 MP JPEGs of about 4.0 MB each with distinct contents, and the same 1 GB random file. Only 64 of the 100 photos were picked, the same 64 in every round. The three rounds ran back to back within six minutes, each with its own web build passed through `--web-root`. Every received photo and the 1 GB file matched the originals' SHA-256. Raw rows are in `runs/galaxy-4-before.csv` to `runs/galaxy-6-queue-32.csv`.

| Round | Page                                     | 64 photos (257 MB) | 1 GB upload      | Peak server memory |
| ----- | ---------------------------------------- | ------------------ | ---------------- | ------------------ |
| 4     | Before #44: one file at a time           | 17.0 s, 121 Mbps   | 40.4 s, 198 Mbps | 151 MB             |
| 5     | Chunk queue, four workers, 16 MiB budget | 10.9 s, 188 Mbps   | 37.3 s, 214 Mbps | 125 MB             |
| 6     | Chunk queue, four workers, 32 MiB budget | 11.4 s, 181 Mbps   | 39.9 s, 200 Mbps | 175 MB             |

Photo time runs from the first photo's start to the last photo's end.

1. One file at a time reached 61% of the 1 GB rate of the same round: each photo waited for its own session request and its last chunk's answer before the next began.
2. The queue cut the batch by 36% and brought it to 88% of the 1 GB rate of its round. Each photo took longer on its own (median 325 ms against 244 ms) because four share the air, but they overlap.
3. Doubling the budget to 32 MiB changed nothing beyond noise: with four workers and 4 MB photos, 16 MiB already lets all four run, and the 1 GB file was limited by the link. The budget stays at 16 MiB.
