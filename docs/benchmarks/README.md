# Benchmarks and device checks

How fast ferry moves files, where the time goes, and whether phones deliver the original bytes. Every number here comes from a run recorded with `--bench`; nothing is estimated.

## Run a measurement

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
| Galaxy hotspot                                      |                           |                    |                   |                    |                   |              |
| Home Wi-Fi                                          |                           |                    |                   |                    |                   |              |

Time AirDrop from tapping the Mac to the file landing, accepting included.

## Device checks

Send each item from the phone to the Mac, then compare with the same item sent by AirDrop (iPhone) or by USB (Galaxy) as the reference:

```bash
scripts/bench/compare-originals.sh ~/Desktop/reference ~/Downloads
```

| Check                                                                                 | iPhone (Safari) | Galaxy (Samsung Internet) | Galaxy (Chrome) |
| ------------------------------------------------------------------------------------- | --------------- | ------------------------- | --------------- |
| Photo picked from the photo library arrives identical (HEIC stays HEIC)               |                 |                           |                 |
| Video picked from the photo library arrives identical (not recompressed)              |                 |                           |                 |
| The same photo and video picked from the Files app arrive identical                   |                 |                           |                 |
| Korean file name survives both directions                                             |                 |                           |                 |
| 20 files picked at once all arrive                                                    |                 |                           |                 |
| Download from the Mac lands where the phone expects (Files, Download folder, gallery) |                 |                           |                 |
| The QR code opens a working page from the camera app                                  |                 |                           |                 |
| Locking the screen mid-upload: what happens                                           |                 |                           |                 |
| Mac firewall on: the phone can still connect                                          |                 |                           |                 |
| Copy an image, long-press the Text box, Paste: the image lands on the Mac clipboard   |                 |                           |                 |

## Results

### Loopback baseline (no radio)

Measured on the Mac itself over `127.0.0.1` with curl on 2026-11-24 (Apple silicon MacBook, Node 24). It shows what ferry can push when the network is not the limit, and that memory does not grow with the transfer.

| Run                           | Size  | Throughput | Peak RSS |
| ----------------------------- | ----- | ---------- | -------- |
| Upload probe                  | 64 MB | 19.8 Gbps  | 150 MB   |
| Upload probe                  | 1 GB  | 16.7 Gbps  | 185 MB   |
| Download probe                | 4 GB  | 115 Gbps   | 194 MB   |
| Real multipart upload to disk | 2 GB  | 11.2 Gbps  | 194 MB   |

Wi-Fi tops out around 1 Gbps, so on a real link the radio, not ferry, should be the bottleneck. Phone runs are still to be recorded.
