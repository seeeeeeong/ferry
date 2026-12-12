# packages/remote

The remote mode protocol. It runs in the phone's browser, in the Mac server (through `node-datachannel/polyfill`) and in the signaling Worker, so it uses only WebCrypto, WebSocket and structural WebRTC interfaces (`src/webrtc.ts`). Each side casts its real `RTCPeerConnection` to `PeerLike` at the edge. Like `packages/contract`, it knows nothing about the apps (lint enforces this), and the apps import the built `dist/` from one entry, `src/index.ts`.

## Commands

```bash
pnpm --filter @skiff/remote test    # vitest; real WebRTC between two peers in one process
pnpm --filter @skiff/remote build   # tsc into dist/, which the server, web and signal import
```

## How a phone connects

1. The Mac derives `hostId` and `hostAuth` from its host secret (`deriveHostIdentity`). `hostId` names the signaling room; `hostAuth` proves the Mac owns it.
2. The QR code is `https://<page>/#h=<hostId>&s=<secret>` (`invite-link.ts`). The secret is the invite token, or later the device's remote key. The fragment never reaches a server.
3. Both sides derive `keyId`, a sealing key and an auth key from the secret with HKDF (`keys.ts`, labels in `KEY_LABELS`). The signaling server sees only `hostId` and `keyId`.
4. The phone opens the room (`PhoneSignal`) and waits for `ready` with the ICE servers; anything else is `HostOfflineError`. The Mac keeps its own socket (`HostSignal`), sends `host-hello` with `hostAuth` and waits for `ready`; anything else is `SignalRejectedError`.
5. The phone offers, the Mac answers, and both trickle ICE candidates (`handshake.ts`). Every negotiation message travels sealed with AES-GCM, with the sender's role and a sequence number in the additional data, and each side accepts only the next number (`seal.ts`). The server can neither read nor change them, nor swap DTLS fingerprints.
6. When the `api` data channel (negotiated, id 0) opens, each side sends an HMAC over the role, `hostId` and both DTLS fingerprints (`confirm.ts`) and checks the other's before anything else. Opening and confirming each have 20 seconds by default.
7. The phone sends `hello` (user agent, and the device secret when it comes back); the Mac answers `welcome`, with new credentials (remote key and device secret) on the first visit (`greeting.ts`, `join-host.ts`). `joinHost` closes the signaling socket when the handshake ends, so a connected phone holds only the data channel.

## Handshake order

Each side holds back its ICE candidates until it has sealed and sent its own description, and releases them after it. Browsers and the polyfill emit candidates while `setLocalDescription` is still running, before the description is sent, and a peer rejects a candidate that arrives before its remote description. Incoming messages are applied one at a time and outgoing ones are sealed one at a time, so sequence numbers go out in the order they were made. Any failure, including an out-of-order or foreign message, ends the handshake with `HandshakeError` and closes the peer.

## Signaling room

`SignalRoom` (`room.ts`) is the whole relay logic; the Worker (`apps/signal`) and the server's test relay (`apps/server/test/support/signal-relay.ts`) only adapt their sockets to `RoomSocket` and give it a store for the host hash and peer numbers.

- The first Mac that proves a `hostAuth` owns the room (its SHA-256 is stored). Another proof is closed with `4401`; the same Mac connecting again replaces its older socket (`4409`).
- Phones get a peer number and are turned away with `host-offline` (`4404`) while no Mac is ready, and all of them when the Mac leaves. At most 8 phones (`4429`). A message over 64 KiB or one that fails its schema closes the socket (`4400`). Close codes and limits are in `signal.ts`.
- The room keeps no list of its own: it asks `sockets()` each time, keeps each socket's role in its tag, and tells sockets apart by identity (`older !== socket`). An adapter must therefore hand the room the same `RoomSocket` object for the same socket every time. The Worker keeps one wrapper per socket in a `WeakMap` (`apps/signal/src/hibernating-socket.ts`); a fresh wrapper per event would make the Mac replace, and close, itself.

## Rules

- Frames are at most 64 KiB: 1 byte type, 4 byte stream (big endian), payload (`frames.ts`). `FrameReader` buffers them and hands them out in order with a timeout. Phase 1 uses `confirm`, `hello`, `welcome`, `ping` and `pong`; the request, response, `window` and `reset` types are for the tunnel in phase 2.
- Tests use `node-datachannel/polyfill` for real WebRTC between two peers in one process, and `test/support/memory-pipes.ts` in place of a signaling server.
