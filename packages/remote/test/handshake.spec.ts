import { RTCPeerConnection } from 'node-datachannel/polyfill';
import { afterEach, describe, expect, it } from 'vitest';

import { toBase64Url } from '../src/base64url.js';
import { FRAME_TYPES, jsonFrame, readFrameJson } from '../src/frames.js';
import { HandshakeError, runHandshake } from '../src/handshake.js';
import { deriveSessionKeys, type SessionKeys } from '../src/keys.js';
import type { PeerLike } from '../src/webrtc.js';
import { memoryPipes } from './support/memory-pipes.js';

const peers: PeerLike[] = [];

const newPeer = (): PeerLike => {
  const peer = new RTCPeerConnection({ iceServers: [] }) as unknown as PeerLike;
  peers.push(peer);
  return peer;
};

const keysOf = (fill: number): Promise<SessionKeys> =>
  deriveSessionKeys(toBase64Url(new Uint8Array(32).fill(fill)));

const connect = (phoneKeys: SessionKeys, hostKeys: SessionKeys) => {
  const [phonePipe, hostPipe] = memoryPipes();
  const common = { hostId: 'host-1', timeoutMs: 5000 };
  return Promise.allSettled([
    runHandshake({
      ...common,
      role: 'phone',
      peer: newPeer(),
      pipe: phonePipe,
      keys: phoneKeys,
    }),
    runHandshake({
      ...common,
      role: 'host',
      peer: newPeer(),
      pipe: hostPipe,
      keys: hostKeys,
    }),
  ]);
};

afterEach(() => {
  for (const peer of peers.splice(0)) {
    peer.close();
  }
});

describe('runHandshake', { timeout: 10_000 }, () => {
  it('opens a confirmed channel when both sides hold the same key', async () => {
    const keys = await keysOf(1);
    const [phone, host] = await connect(keys, keys);

    expect(phone.status).toBe('fulfilled');
    expect(host.status).toBe('fulfilled');
    if (phone.status !== 'fulfilled' || host.status !== 'fulfilled') {
      return;
    }
    phone.value.send(jsonFrame(FRAME_TYPES.hello, { userAgent: 'test' }));
    const frame = await host.value.frames.next(2000);

    expect(frame.type).toBe(FRAME_TYPES.hello);
    expect(readFrameJson(frame)).toEqual({ userAgent: 'test' });
  });

  it('fails when the phone holds another key', async () => {
    const [phone, host] = await connect(await keysOf(1), await keysOf(2));

    expect(phone.status).toBe('rejected');
    expect(host.status).toBe('rejected');
  });

  it('fails at the confirm step when only the auth keys differ', async () => {
    const shared = await keysOf(1);
    const other = await keysOf(2);
    const [phone, host] = await connect(shared, {
      ...shared,
      auth: other.auth,
    });

    expect(phone.status === 'rejected' && phone.reason).toBeInstanceOf(
      HandshakeError,
    );
    expect(host.status === 'rejected' && host.reason).toBeInstanceOf(
      HandshakeError,
    );
  });
});
