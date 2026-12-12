---
name: skiff
description: Laptop-to-phone file and text transfer on the local network. One design system for the Mac popover, the host page in a browser tab, and the phone page.
---

# Design System: skiff web UI

Source of truth: the chosen mockups `docs/design/prototypes/popover-structure/mockup_a.html` (popover), `browser_b.html` (host page at 1280px) and `phone_a.html` (phone), reconciled with the shipped tokens in `src/styles.css` and `src/host.css`. Where this file and a mockup disagree, this file wins. The CSS block in section 2 is normative; prose never restates a value differently.

Shells: `host.html` runs as `body[data-shell='mac']` inside the NSPopover WKWebView and as `body[data-shell='browser']` in a tab. `index.html` is the phone page. Theme follows `prefers-color-scheme` (WKWebView follows the Mac appearance); no in-page theme switch.

## 1. Principles

1. **The device is the drop target.** A device avatar is both the status and the place you drop or tap to send. On the phone the Mac is one big avatar, and that avatar is the send button.
2. **Action slot first.** Anything that needs the user (approval, a transfer in progress, a fresh result, a problem) sits directly under the header, one at a time, never below the devices.
3. **One place per fact.** Each fact appears once: bytes once per transfer, the receive folder once (native Open Folder tooltip in the Mac shell, footer in the browser tab), a pending device once (the approval card; its avatar is a neutral placeholder).
4. **Quiet when connected.** The radar and QR exist only while waiting for the first device. Hints appear only while they help (a drag in progress). Status words live in tooltips and accessible labels; the visible cue is a dot or a ring.
5. **Two sides, one vocabulary.** The Mac and the phone use the same words, type scale and component shapes, so a transfer reads the same from either end.

## 2. Color tokens

Light values on `:root`, dark values under `@media (prefers-color-scheme: dark)`. Names keep the current ones where the mockups agree; new and changed names are listed in section 10.

```css
:root {
  /* surfaces */
  --bg: #eef2f8; /* browser tab and phone page base */
  --surface: #ffffff; /* avatar disc, code digit, QR plate */
  --glass: rgba(255, 255, 255, 0.66); /* cards, banners, phone tip */
  --glass-line: rgba(0, 0, 0, 0.06); /* 0.5px hairline on glass */
  --glass-strong: rgba(
    246,
    246,
    248,
    0.88
  ); /* stand-in material when there is no NSPopover */
  --blur: saturate(180%) blur(28px);
  --field: rgba(
    120,
    120,
    128,
    0.12
  ); /* buttons, inputs, "+N more", browser slot */
  --track: rgba(120, 120, 128, 0.18); /* progress track, button hover */
  --hover: rgba(0, 0, 0, 0.05); /* row and avatar hover, browser sidebar fill */
  --separator: rgba(60, 60, 67, 0.12);
  --outline: rgba(60, 60, 67, 0.32); /* offline disc, pending dashed ring */
  --wall-a: #8ec5ff;
  --wall-b: #b8f0e0;
  --wall-c: #ffd6e8;
  /* text */
  --text: #1d1d1f;
  --muted: #6e6e73;
  --on-accent: #ffffff;
  /* accent */
  --accent: #007aff; /* fills, rings, focus; never body text */
  --accent-2: #18c4c8; /* wordmark gradient, progress bar end */
  --accent-strong: #0066d6; /* primary button fill */
  --accent-text: #0062cc; /* links, drop hint text, hot avatar name */
  --accent-soft: rgba(
    0,
    122,
    255,
    0.12
  ); /* drop hint, hot disc, live table row */
  --ring-line: rgba(0, 122, 255, 0.2); /* radar rings, waiting only */
  /* status */
  --success: #34c759;
  --success-text: #1b7f3b;
  --warning: #ff9f0a;
  --warning-text: #a35200;
  --danger: #ff3b30;
  --danger-text: #c4271d;
  /* file kinds (tile fill) */
  --kind-image: linear-gradient(160deg, #ffd60a, #ff9f0a);
  --kind-video: linear-gradient(160deg, #5ac8fa, #007aff);
  --kind-audio: linear-gradient(160deg, #ff7eb3, #ff2d55);
  --kind-document: linear-gradient(160deg, #ff6b5e, #ff3b30);
  --kind-text: linear-gradient(160deg, #64d2ff, #30b0c7);
  --kind-archive: linear-gradient(160deg, #a2a2a8, #6e6e73);
  --kind-other: linear-gradient(160deg, #7d9bff, #4b5bd6);
  /* depth */
  --shadow-soft: 0 10px 24px -16px rgba(20, 40, 80, 0.45);
  --shadow-pop:
    0 30px 60px -24px rgba(20, 40, 80, 0.5), 0 0 0 0.5px rgba(20, 40, 80, 0.12);
  color-scheme: light dark;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #05070c;
    --surface: #2c2c2e;
    --glass: rgba(58, 58, 62, 0.6);
    --glass-line: rgba(255, 255, 255, 0.07);
    --glass-strong: rgba(40, 40, 44, 0.88);
    --field: rgba(120, 120, 128, 0.24);
    --track: rgba(120, 120, 128, 0.32);
    --hover: rgba(255, 255, 255, 0.07);
    --separator: rgba(84, 84, 88, 0.5);
    --outline: rgba(235, 235, 245, 0.3);
    --wall-a: #0a3a8a;
    --wall-b: #0b4f45;
    --wall-c: #4a1838;
    --text: #f5f5f7;
    --muted: #98989d;
    --accent: #0a84ff;
    --accent-2: #3fd9d6;
    --accent-strong: #0071e3;
    --accent-text: #5aaeff;
    --accent-soft: rgba(10, 132, 255, 0.2);
    --ring-line: rgba(63, 217, 214, 0.22);
    --success: #30d158;
    --success-text: #30d158;
    --warning: #ffb340;
    --warning-text: #ffb340;
    --danger: #ff453a;
    --danger-text: #ff6961;
    --shadow-soft: 0 10px 24px -16px rgba(0, 0, 0, 0.9);
    --shadow-pop:
      0 30px 60px -24px rgba(0, 0, 0, 0.9), 0 0 0 0.5px rgba(255, 255, 255, 0.1);
  }
}
```

Status mapping: **online** = filled `--success` dot; **offline** = hollow disc and hollow dot in `--outline`, name in `--muted`; **pending** = no fill, dashed `--outline` ring, muted label; **busy** = `--accent` progress ring; **error** = `--danger-text` text. Status is never color alone: online vs offline also differs by fill vs hollow, and the words are in the label.

Pairs that must pass AA (measured, opaque backgrounds; glass sits over these):

| Pair                                                                 | Light                       | Dark               |
| -------------------------------------------------------------------- | --------------------------- | ------------------ |
| `--text` on `--surface`                                              | 16.8                        | 15.6 (on #1c1c1e)  |
| `--muted` on `--surface` / `--glass-strong`                          | 5.07 / 4.70                 | 4.85 / 5.11        |
| `--muted` on `--bg`                                                  | 4.51 (do not darken `--bg`) | 5.9                |
| `--on-accent` on `--accent-strong`                                   | 5.42                        | 4.70               |
| `--accent-text` on `--surface`                                       | 5.80                        | 5.93               |
| `--accent-text` on `--accent-soft`                                   | 4.96                        | 4.81               |
| `--danger-text` / `--warning-text` / `--success-text` on `--surface` | 5.75 / 5.58 / 5.07          | 4.94 / 7.81 / 6.89 |
| `--accent` focus ring and progress ring vs surface (3:1 graphics)    | 4.02                        | passes             |

`--accent` (4.02:1) is never used for text. `--success` dots and white checks on `--success` (2.2:1) and the `--outline` ring (1.8 to 2.4:1) are redundant cues only; the adjacent text or label carries the state.

**Glass rule.** In the Mac shell the page background is transparent and the NSPopover material shows through; only cards use `--glass`. In the browser tab and on the phone the page is `--bg` with three blurred `--wall-*` radial blobs (blur 50 to 60px, opacity 0.7 to 0.8) behind glass containers.

## 3. Type

Families (unchanged): `--font-text` and `--font-display` (system SF stack), `--font-numbers` (`ui-rounded`). Four sizes only.

| Size | Weight                                                          | Line height                | Use                                                                                                                                                |
| ---- | --------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11px | 400                                                             | 1.35                       | Activity sub line, card meta (bytes, speed, time left), per-file status in cards                                                                   |
| 13px | 400 body, 500 names and header buttons, 600 buttons, 650 titles | 1.4 (1.2 for avatar names) | Popover and browser base: body, avatar names, row names, card titles, section titles, footer, phone secondary (notes, row sub lines, header "who") |
| 15px | 400 body, 500 row names, 600 buttons, 650 titles                | 1.35                       | Phone base: inputs, buttons, section headings, card titles; popover waiting title "Scan to connect"; browser action slot title                     |
| 20px | 650 (700 for code digits)                                       | 1.25                       | Phone hero title, browser waiting title, pairing code digits                                                                                       |

- **Wordmark.** "skiff" in lowercase, `Skiff Wordmark` (assets/fonts/skiff-wordmark.woff2) 900, line height 1, letter spacing -0.035em, text filled with `linear-gradient(100deg, --accent, --accent-2 50%, --accent)` at `200% 100%`. Sizes: 20px popover header, 28px browser and phone headers. It is the only text outside the scale and the only gradient text. Disconnected or expired phone: gradient replaced by `--muted` at 0.75 opacity. Accessible name `skiff`.
- **Tabular numbers.** Every changing number (bytes, speed, time left, sizes, counts, code digits) uses `--font-numbers` with `font-variant-numeric: tabular-nums` so values do not jitter.
- Section titles are 13px/650 `--muted` (popover, browser) or 15px/650 `--text` (phone), sentence case. No uppercase, no letter-spaced labels anywhere.
- Long names truncate with an ellipsis on one line; avatar names clamp to two lines, centered. The full name goes in `title`.

## 4. Spacing, radii, sizes

Spacing steps: 2, 4, 6, 8, 10, 12, 16, 20, 24, 28px. Popover gutters 12 to 16px; phone content gutter 16px; browser 20 to 28px.

Radii (tokens):

| Token            | Value | Use                                                                                                 |
| ---------------- | ----- | --------------------------------------------------------------------------------------------------- |
| `--radius-row`   | 8px   | rows, header and popover buttons, code digits (popover), drop hint, focus ring                      |
| `--radius-inner` | 12px  | QR plate, avatar cell hover, browser action slot, phone inputs, phone tip, "+N more" (10px allowed) |
| `--radius-card`  | 14px  | popover and phone cards, phone primary button (`--radius-button` = 14px)                            |
| `--radius-panel` | 18px  | browser glass container, browser QR plate                                                           |
| `--radius-icon`  | 22.5% | file kind tiles                                                                                     |
| `--radius-pill`  | 999px | phone pill buttons, avatars and dots (50%)                                                          |

Sizes:

| Element            | Popover                                                                   | Browser tab                                                                   | Phone                                         |
| ------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------- |
| Device avatar disc | 56px rest, 72px while dragging; cell 82px wide (96px dragging); icon 24px | sidebar row 40px high, 28px circle, 15px icon; dragging 64px row, 40px circle | Mac hero 148px, icon 60px stroke 1.3          |
| Status dot         | 13px, 2.5px `--surface` border, at bottom right                           | 8px at row end                                                                | 22px, 3.5px border; 34px with check when sent |
| Progress ring      | 3px, 5px outside the disc                                                 | 16px mini ring at row end                                                     | 6px, 11px outside the disc                    |
| Pending ring       | 2px dashed, 4px outside                                                   | none (row only)                                                               | 2px dashed, 8px outside                       |
| File tile          | 32px in Activity, 24px in cards                                           | 24px in table                                                                 | 40px From Mac, 28px in sending list           |
| Row height         | Activity 44px (6px padding + 32px tile)                                   | table row 44px, sidebar row 40px                                              | 56px minimum                                  |
| Buttons            | header 28px (icon 28x28), card 32px, small 24px                           | header 32px, slot 32px                                                        | primary 50px, pill 32px, inputs 44px          |
| QR                 | 136px on a 8px-padded white plate                                         | 200px, 12px padding                                                           | none                                          |
| Code digit         | 36x40px                                                                   | 36x40px                                                                       | 52x60px                                       |

**Popover dimensions.** Width 360px fixed. Web area max 560px. Native footer 36px, drawn by the Mac app. Height budget per region (measured from the mockup): header 48, action slot 0 to ~200, device row ~104 (two-line name 120, dragging ~140), Activity title 28 plus 44 per row, footer 36. Targets: waiting ~376px, connected with 3 rows ~358px (must stay at or under 420px), any state at or under 560 + 36px. Activity is the only region that gives up space: it shows up to 5 rows at rest, fewer when the slot is open (approval or receiving 2, done or slot plus "+N more" 1), and is the only region that scrolls.

**Breakpoints.** Browser tab: at 760px and wider, two columns (300px sidebar, fluid main) inside one glass container, max width 1200px, 28px page gutter. Below 760px the host page uses the popover layout at full width with a 16px gutter. Phone page: single column, max width 480px centered, 16px gutter; it never switches layout.

## 5. Components

### Header (all surfaces)

Anatomy: wordmark left; tools right. Popover: `Choose files` (28px, `--field`, plus icon, 13/500) and a 28px QR icon button "Connect another device"; both hidden in waiting. Padding 12px 10px 8px 16px. Browser: same at 32px, padding 18px 28px 14px. Phone: wordmark plus "who" at the right, 13/600: online dot and the Mac name; "Not connected yet" (muted); dashed dot and "Waiting for approval" (muted). Reconnecting: muted "Reconnecting" with a hollow dot; expired: "Scan the QR again" and the grey wordmark. Min height 44px. The QR button opens the waiting block in the action slot with a Close button.

### Device avatar (popover row; browser sidebar row is its list form)

A `<button role="listitem">` in a horizontally scrolling row (`role="list"`, label "Devices", no visible scrollbar). Disc on `--surface` with `--shadow-soft`, device icon, status dot, name below.

- **Online:** filled disc, `--success` dot. Title "Connected. Drop files here or click to choose". Click opens the file picker for that device.
- **Offline:** transparent disc, 1.5px `--outline` border, no shadow, `--muted` icon and name, hollow dot. Title "Offline. Last seen yesterday". Still accepts a drop at 56px without the hot treatment; the files become Offered rows and wait until the device opens skiff.
- **Pending:** transparent disc, dashed `--outline` ring rotating, label "Pending", no dot. Label "Pending device, see request above". Shown only while its approval card is in the slot.
- **Busy:** conic `--accent` ring over `--track` showing the transfer percent. No numbers on the avatar; bytes live in the slot card. Label "iPhone, receiving".
- **Hot (dragging):** every online disc grows to 72px with a 2px dashed `--accent` outline, offset 4px. The disc under the pointer turns solid outline, `--accent-soft` fill, name in `--accent-text` 650. Browser sidebar: row grows to 64px with an inset 1.5px `--accent` line and `--accent-soft` fill.
- Hover: `--hover` on the 82px cell, radius 12px. Right-click opens the existing rename and forget sheet (`--glass-strong`). A drop outside any avatar keeps the current rule: the only online device, else ask which.

### Action slot (popover card; browser strip)

One item at a time, priority: problem > approval > receiving > done. Others collapse into one "+N more" row below the card (`--field`, radius 10px, "+1 more" 13/650 then a muted one-line summary such as "Receiving from iPhone, about 24 s left"); clicking it promotes the next item. Popover card: `--glass`, 0.5px `--glass-line`, radius 14px, padding 12px, gap 10px, `--shadow-soft`, `role="group"` with a label. Browser: a horizontal strip, `--field`, radius 12px, padding 14px 16px, title 15/650, everything on one line.

- **Approval:** 32px badge with the device icon, title "Android tablet wants to connect", muted "Approve if the tablet shows the same code.", four code digits centered, `Decline` (`--field`) and `Approve` (`--accent-strong`, `--on-accent`) in two equal columns.
- **Receiving:** title "Receiving 2 files from iPhone", `Cancel` link right. 4px progress bar (`--track`, fill `--accent` to `--accent-2`). One meta line, 11px tabular: "310 MB of 1.2 GB, 38 MB/s" left, "About 24 s left" right. Popover lists files (24px tile, name, check in `--success` or "Receiving" muted). Browser shows only the summary; per-file rows are in the Activity table.
- **Done:** `--success` badge with a check, "Received 2 files from iPhone", muted "1.2 GB in 32 s", dismiss icon. Popover lists files with a small `Show in Finder` button each; browser has one `Show in Finder`. While the done card is shown its files are not repeated in Activity; on dismiss they become the top Activity rows.
- **Problem:** same card with `--danger-text` title and one recovery action (for example a network error). Highest priority because nothing else works without it.

### Activity row (popover list; browser table)

Offered and recent merge into one list, newest first. Popover section title "Activity" (13/650 muted) with a hairline `--separator` above, inset 4px. Row: tile, name 13/500, sub line 11px muted "<direction> <device>, <when>", trailing icon action revealed on hover or focus (opacity 0 to 1), hover `--hover` radius 8px. Browser: table columns Name, Device, Size, When, action; header 13/600 muted; 44px rows with hairlines; action is a link right-aligned in a 140px column.

- **Received file:** sub "From iPhone, 2 h ago"; action Show in Finder (magnifier icon in the popover).
- **Sent file:** sub "To iPhone, yesterday"; action Show in Finder.
- **Offered file** (on offer to the phone, not yet downloaded): sub "Offered to iPhone, today"; action "Stop offering".
- **Text:** `--kind-text` tile, name is the first line of the text, sub "Text from iPhone, yesterday"; action "Copy".
- **Image:** `--kind-image` tile with the extension; same as received or sent.
- **Error:** sub line in `--danger-text` "Failed, <reason>"; action "Retry" for sent items, none for received.
- **Live (browser only):** in-flight rows get `--accent-soft` background and "Receiving" in place of the action. The popover never shows in-flight files in Activity; they are in the slot.

### Waiting / QR block (popover and browser, waiting only)

Popover: 224px radar area: three concentric rings (176px with an `--accent-soft` radial glow, 214px breathing, 252px dashed), all `--ring-line`, around a 136px QR on a white plate (radius 12px, `--shadow-soft`). Below: "Scan to connect" 15/600, "or open skiff.local" 13 muted, centered, 22px bottom padding. Browser: no radar; 200px QR left, "Scan to connect" 20/650 and "or open skiff.local" 15 muted right, centered block max 620px, 80px from the top; the sidebar shows "Devices" and "No devices yet." The QR is always black on white in both themes.

### Drop hint (popover and browser)

A single line, `--accent-soft` fill, `--accent-text` 13/600, radius 8px, down-arrow icon: "Drop on a device to send". Exists only while a Finder drag is over the window. If no device is online during the drag it reads "No device is online". Never shown at rest.

### Phone hero (phone)

The Mac avatar centered, 24px above, with the title (20/650) and up to two notes (13 muted) below. The avatar is one `<button>` labelled with the Mac name that opens the file picker.

- **First visit (idle):** muted icon, no dot, "Connect to <Mac name>", note "The Mac shows a code to confirm it's you."
- **Approval (pending):** transparent disc, dashed rotating ring, "Waiting for the Mac to approve", code digits, note "Check that the Mac shows the same code."
- **Rest (connected):** filled disc, online dot, "Tap to choose files", note "Saves to ~/Downloads/skiff on the Mac."
- **Sending:** `--accent` ring shows percent (it is the progress control: `role="progressbar"` with value), "Sending 2 files", notes "310 MB of 1.2 GB, 38 MB/s" (tabular) and "About 24 s left", `Cancel` link 15px. Tapping the avatar again queues more files.
- **Sent:** full `--success` ring, 34px check dot, "Sent 2 files", note "1.2 GB in 32 s"; below the list a secondary "Send more" button.
  Below the hero during sending: file rows (28px tile, name, "Sending" muted or a `--success` check labelled "Sent").

### From Mac row (phone)

Section heading "From Mac" 15/650. Row min 56px: 40px tile, name 15/500, size 13 muted tabular, `Save` pill (32px, `--accent-soft`, `--accent-text` 15/600), plus an `Open` pill before it for types `viewableType` allows. Hairline between rows. Shown in rest, sending and sent.

Receive sheet (phone): when the Mac offers files, a bottom `<dialog>` in `--glass-strong` with the panel radius and `--shadow-pop` rises 24px over 240ms on a 30% black backdrop. Title 19/700 "Your Mac sent Quote.pdf" (or "Your Mac sent 3 files"), muted note "Save to keep it on this phone.", the file rows, then a full-width primary `Save` and a secondary `Later` for one file; with several, each row has its own `Save` pill that turns to a muted "Saved", and only `Later` sits below. The sheet closes itself 0.9s after the last file is saved.

### Text box (phone)

Heading "Text". Textarea min 88px, `--field`, radius 12px, padding 12px 14px, 15px, placeholder "Type or paste text", label "Text to send". `Send` pill right-aligned below.

### Banners (phone and host)

- **Home Screen tip (phone):** only after the first successful send, inside the sent stack, never at the top. Glass, radius 12px, min 44px, share icon, "Add skiff to your Home Screen", `How` link, dismiss.
- **Unfinished files (phone):** glass banner above From Mac listing files the Mac holds part of, with "Pick the same file again to continue." Shown only when the list is not empty.
- **Notice (host):** the drop hint above, or a problem card in the action slot. No standing banners.
- **Phone first visit and approval forms:** input "Name this phone" (not built yet: it needs a server change and is waiting on a decision), primary "Ask to connect", note "Files go over this Wi-Fi only."; in approval a secondary `Cancel` and "Codes don't match? Cancel, then scan the QR code again."

### Footers

Mac shell: no web footer; the native row (Open Folder, Settings, Quit with key equivalents in `--muted`, full opacity) is the only footer, and Open Folder's tooltip carries the receive path. Browser tab: one muted line: folder icon, "Saving to **~/Downloads/skiff**", "Set with `skiff --dir <path>`" (11px mono on `--field`), and right-aligned "Phones open skiff.local".

## 6. Layout per surface

Popover (360px), top to bottom in priority order:

```
+--------------------------------------+
| skiff            [+ Choose files][QR]|  1 header
| [ action slot card ]                 |  2 slot (when present)
| [ +1 more ...........................]|
| (Drop on a device to send)           |    drag only
|  (o)     (o)     ( )                 |  3 device row, 56px avatars
| iPhone  Android  Pending             |
|--------------------------------------|
| Activity                             |  4 Activity (only region that scrolls)
| [T] IMG_1980.HEIC                    |
|     From iPhone, 2 h ago         (Q) |
|--------------------------------------|
| Open Folder ⌘O   Settings ⌘,  Quit ⌘Q|  5 native footer
+--------------------------------------+
Waiting: 1 header (wordmark only), radar + QR, "Scan to connect", footer.
```

Browser tab (760px and wider):

```
skiff                                   [+ Choose files][QR]   1 header
+----------------+-------------------------------------------+
| Devices        | [ action slot strip ................. ]   |  2 slot
| (drop hint)    | Activity                                  |
| (o) iPhone   * | Name        Device      Size  When   Act  |  3 Activity table
| ( ) Android  o | ...                                       |
|                |                                           |
| sidebar 300px  |                                           |
+----------------+-------------------------------------------+
Saving to ~/Downloads/skiff   Set with skiff --dir <path>   Phones open skiff.local
```

Priority: slot, devices, Activity, footer. Waiting: sidebar "No devices yet.", main shows the QR block.

Phone (max 480px):

```
skiff                    * leesinseong's MacBook   1 header
              (  Mac  )                            2 hero = send button + progress
          Tap to choose files
      Saves to ~/Downloads/skiff on the Mac.
[sending rows, while sending]                      3 this transfer
From Mac                                           4 From Mac
[T] Quote.pdf   2.4 MB                  (Save)
Text                                               5 text box
[ Type or paste text                     ]
                                        (Send)
[Home Screen tip, after the first send]            6 banner
```

## 7. Motion

| What                                           | How                               | Duration, easing                             |
| ---------------------------------------------- | --------------------------------- | -------------------------------------------- |
| Avatar disc 56 to 72px on drag enter and leave | width and height                  | 180ms `cubic-bezier(0.2, 0.8, 0.2, 1)`       |
| Drop hint, slot card enter and leave           | opacity plus 4px translateY       | 160ms same easing                            |
| Radar middle ring breathing (waiting only)     | scale 1 to 1.04, opacity to 0.5   | 3.2s ease-in-out, infinite                   |
| Pending dashed ring                            | rotate one turn                   | 9s linear popover, 12s phone, infinite       |
| Progress ring and bar                          | follow progress events            | 200ms linear on each step                    |
| Phone wordmark when connected                  | gradient position slides (`tide`) | 6s linear, infinite; host wordmark is static |
| Activity action reveal                         | opacity                           | 120ms ease-out                               |

Reduced motion (`prefers-reduced-motion: reduce`): all animations stop and transitions become instant; radar rings and the pending ring render static (dashed stays dashed, so the state still reads); progress still updates, just without easing. Nothing conveys state by motion alone.

## 8. Copy and vocabulary

- Shared words on both sides: **Sending**, **Receiving**, **Sent**, **Received**, **From Mac**, **Activity**, **Offered**. Mac side: "Receiving 2 files from iPhone", "Received 2 files from iPhone". Phone side: "Sending 2 files", "Sent 2 files". Never "Upload", "Download", "Inbox", "Recent" in UI copy.
- Waiting copy: "Scan to connect" / "or open skiff.local".
- Sentence case everywhere in the web UI. No all caps, no letter-spaced labels, no exclamation marks. Product name is lowercase "skiff". The native footer keeps macOS title case (Open Folder) because it is native chrome.
- Short declarative sentences ending in a period for notes; titles and buttons without periods.
- Numbers: "310 MB of 1.2 GB, 38 MB/s", "About 24 s left", "1.2 GB in 32 s", relative times "2 h ago", "yesterday", "Monday", "last week".
- Status words (Connected, Offline, Last seen yesterday, Receiving) go in `title` and `aria-label`, not in a visible line under the avatar.

## 9. Accessibility checklist

- [ ] Every pair in section 2 passes AA in light and dark; no text in `--accent`; key glyphs in the native footer at full `--muted`.
- [ ] Status never by color alone: fill vs hollow, dashed ring, and the accessible label "iPhone, connected" / "Android phone, offline, last seen yesterday" / "iPhone, receiving".
- [ ] All controls are `<button>` or native inputs, reachable by Tab in visual order (header, slot, devices, Activity). Device row is `role="list"`; arrow keys move between avatars.
- [ ] Focus ring: 2.5px `--accent` outline, offset 2px, radius 8px, on `:focus-visible`. Activity hover actions also appear on `:focus-within`.
- [ ] Choose files and each online avatar open the file picker, so drag and drop is never the only way to send.
- [ ] Progress exposed as `role="progressbar"` with `aria-valuenow` (popover bar, phone hero ring); slot changes announced through a polite live region ("Receiving 2 files from iPhone", "Received 2 files from iPhone"); approval request announced assertively.
- [ ] Approval code read as digits ("Code 4 8 2 1").
- [ ] Phone targets at least 44px for primary actions; pills at least 32px high with 8px spacing.
- [ ] Reduced motion honored (section 7). VoiceOver labels on icon-only buttons (QR, dismiss, Show in Finder).
- [ ] QR has an accessible name ("QR code for skiff.local") and the text alternative "or open skiff.local" is always visible.
- [ ] Truncated names carry the full name in `title` and the accessible name.

## 10. Migration notes

Component map (current to new):

| Current                                                        | New                                                                                                                                           |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `features/radar`, `.radar`, `.ping`, `.radar-slot`, `.mac-orb` | Waiting block, rendered only in waiting. The Mac center orb is removed (the Mac is the host, not a target).                                   |
| `.bubble`, `.orb`, `.orb.small`, `.dot`                        | Device avatar. `[data-state='offline']` to offline, `[data-state='pending']` to pending, `.busy` to busy ring, `.hot` to hot                  |
| `.bubble-line`, `.bubble-name`                                 | Name only; status text moves to `title` and `aria-label`                                                                                      |
| `.bubble.overflow`                                             | Removed; the row scrolls horizontally                                                                                                         |
| `.bubble.got`                                                  | Removed; arrival is shown by the done card                                                                                                    |
| `features/approval`, `.ask-head`                               | Action slot approval                                                                                                                          |
| `.done-head`, receiving panel, `.bar-t`, `.pct`                | Action slot receiving and done; one bytes line per card                                                                                       |
| `.recent`, `.recent-list`, offered list                        | Activity (one list)                                                                                                                           |
| `.pop-head`, `.icon-btn`, `components/app-header.ts`           | Header                                                                                                                                        |
| `.notice`, `.radar-problem`                                    | Drop hint and the problem card in the slot                                                                                                    |
| `.addr` pill                                                   | Plain "or open skiff.local" line (popover) and browser footer text                                                                            |
| `.pop-foot`                                                    | Browser shell only; removed under `data-shell='mac'`                                                                                          |
| Phone `.dial*`, `components/progress-dial.ts`                  | Phone hero; `.dial-hint` copy follows hero state                                                                                              |
| Phone `.status-pill`                                           | Header "who"                                                                                                                                  |
| Phone `.home-hint`                                             | Home Screen tip, after the first send only                                                                                                    |
| Phone `.group-title`, `.group`                                 | Section heading 15/650 sentence case                                                                                                          |
| Phone `.unfinished-hint`, `features/upload/unfinished-list.ts` | Unfinished files banner                                                                                                                       |
| Phone `features/inbox`                                         | From Mac rows                                                                                                                                 |
| Phone `.chip`                                                  | Pill button; `.file-row` to From Mac row and sending row; `.text-area` to text box; `features/access` to first visit and approval hero states |

Deleted outright: the radar outside waiting; the web receive-folder footer in the Mac shell; the "Drop files on a device" hint block in `host/body.ts` (replaced by the drag-only drop hint); duplicated byte counts (ring percent text, second bytes line); all-caps section labels (`.group-title` uppercase and letter spacing); the 8-step font size set (12, 12.5, 14, 14.5, 16, 24, 32, 40 map to 11, 13, 15 or 20).

Tokens:

| Change  | Token                                                                                                                                                                        | Note                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Added   | `--hover`, `--outline`, `--radius-row` (8px), `--radius-panel` (18px)                                                                                                        | from the mockups; `--hover` matches Swift `rowHover`                                                    |
| Moved   | `--accent-strong`, `--accent-text`, `--success-text`, `--warning-text`, `--danger-text`, `--ring-line`, `--shadow-soft`, `--shadow-pop`                                      | from `host.css` into the shared `:root` in `styles.css`                                                 |
| Value   | `--glass`                                                                                                                                                                    | light 0.62 to 0.66 (matches Swift `card`), dark to rgba(58,58,62,0.6)                                   |
| Value   | `--glass-line`                                                                                                                                                               | white highlight to a dark 0.06 hairline (light), 0.07 white (dark)                                      |
| Value   | `--glass-strong`                                                                                                                                                             | to rgba(246,246,248,0.88) / rgba(40,40,44,0.88)                                                         |
| Value   | `--surface` dark                                                                                                                                                             | #1c1c1e to #2c2c2e so discs lift off dark glass                                                         |
| Value   | `--track`                                                                                                                                                                    | 0.16/0.30 to 0.18/0.32                                                                                  |
| Value   | `--radius-card` 22 to 14px; `--radius-inner` 14 to 12px (matches Swift `radiusInner`)                                                                                        |                                                                                                         |
| Removed | `--line`                                                                                                                                                                     | unused; use `--separator`                                                                               |
| Removed | `--accent-ring`                                                                                                                                                              | use `--ring-line` or the `--accent` focus ring                                                          |
| Removed | `--radar-glow`                                                                                                                                                               | radar glow uses `--accent-soft`                                                                         |
| Removed | `--shadow-card`                                                                                                                                                              | use `--shadow-soft`                                                                                     |
| Removed | `--radius-thumb`                                                                                                                                                             | tiles use `--radius-icon`                                                                               |
| Removed | `--gap`                                                                                                                                                                      | use the spacing steps in section 4                                                                      |
| Kept    | `--bg`, `--kind-*`, `--font-*`, `--wall-*`, `--blur`, `--accent`, `--accent-2`, `--accent-soft`, `--field`, `--separator`, `--text`, `--muted`, `--on-accent`, status colors | mockup `--page`, `--k-*`, `--font`, `--font-num`, `--card`, `--card-line`, `--panel` map to these names |

Native mirror (`apps/mac/Sources/SkiffUI/Common/Tokens.swift`): if `--glass-line` or `--separator` change, update `cardLine` and `separator` together. Known drift to settle separately: Swift colors PDF red and generic documents violet, while the web `--kind-document` is red and `--kind-other` violet; Swift `card` dark is white 0.06 vs web dark glass rgba(58,58,62,0.6).
