# apps/signal

The signaling server for remote mode: a Cloudflare Worker with one Durable Object per Mac (`HostRoom`, found by `hostId`). It relays sealed handshake messages between the Mac and phones and never reads them. The room logic is `SignalRoom` in `@skiff/remote`, shared with the test relay in `apps/server/test/support/signal-relay.ts`; this app only adapts it to the hibernation WebSocket API.

## Commands

```bash
pnpm --filter @skiff/signal test     # host path parsing; room logic is tested in packages/remote
pnpm --filter @skiff/signal check    # wrangler bundle without deploying
pnpm --filter @skiff/signal deploy   # needs a Cloudflare login (wrangler login) or CLOUDFLARE_API_TOKEN
```

Do not run `wrangler dev` from a shell; add it to process-compose if a local Worker is needed.

## Rules

- `GET /hosts/:hostId?role=host|phone` upgrades to a WebSocket. Anything else is `404`.
- The first Mac that proves a `hostAuth` owns the room (its SHA-256 is stored). A later Mac with another proof is closed with `4401`.
- At most 8 phones per room, messages up to 64 KiB. Rate limits per IP come with TURN in phase 5.
