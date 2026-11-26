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

| Check                                                                                 | iPhone (Safari) | Galaxy (Samsung Internet)                                           | Galaxy (Chrome) |
| ------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------- | --------------- |
| Photo picked from the photo library arrives identical (HEIC stays HEIC)               |                 | Pass                                                                |                 |
| Video picked from the photo library arrives identical (not recompressed)              |                 | Pass                                                                |                 |
| The same photo and video picked from the Files app arrive identical                   |                 | Pass                                                                |                 |
| Korean file name survives both directions                                             |                 | Pass                                                                |                 |
| 20 files picked at once all arrive                                                    |                 | Pass                                                                |                 |
| Download from the Mac lands where the phone expects (Files, Download folder, gallery) |                 | Pass                                                                |                 |
| The QR code opens a working page from the camera app on the first try (no reload)     |                 | Recheck (Pass was recorded before the `SameSite=Strict` cookie fix) |                 |
| Locking the screen mid-upload: what happens                                           |                 | Resumed and finished, SHA-256 identical (1 GB)                      |                 |
| Mac firewall on: the phone can still connect                                          |                 | Not tested                                                          |                 |
| Copy an image, long-press the Text box, Paste: the image lands on the Mac clipboard   |                 | Pass                                                                |                 |
| Open a PDF from the Mac, then save it from the browser's viewer                       |                 |                                                                     |                 |
| Turn the screen off mid-download: within 4 minutes the Mac closes the file (`lsof`)   |                 |                                                                     |                 |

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

### Galaxy hotspot, Samsung Internet (2026-11-24)

One Galaxy phone (Android 10, Samsung Internet 30) with the Mac joined to the phone's own hotspot, a 1 GB random file, three rounds with a change between each. Every uploaded copy matched the original's SHA-256. Raw rows are in `runs/galaxy-*.csv`.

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
