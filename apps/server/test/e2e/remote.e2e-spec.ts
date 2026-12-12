import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { HostEvent } from '@skiff/contract';
import {
  FRAME_TYPES,
  joinHost,
  parseRemoteInvite,
  type PeerLike,
} from '@skiff/remote';
import { RTCPeerConnection } from 'node-datachannel/polyfill';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketServer } from 'ws';

import { EventStream } from '../../src/common/events/event-stream.js';
import { startSkiff, type Skiff } from '../../src/main.js';
import {
  lan,
  MemoryClipboard,
  RecordingAnnouncer,
  StaticInterfaces,
} from '../support/fakes.js';
import { startSignalRelay } from '../support/signal-relay.js';

const GALAXY =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const PAGE = 'https://skiff.test/';

let skiff: Skiff;
let relay: Awaited<ReturnType<typeof startSignalRelay>>;
let scratch: string;
let hostEvents: HostEvent[];

const launch = (signalUrl: string, state: string): Promise<Skiff> => {
  const host = new EventStream<HostEvent>();
  hostEvents = [];
  host.subscribe((event) => hostEvents.push(event));
  return startSkiff(
    {
      host: '127.0.0.1',
      ports: [0],
      announceName: false,
      receiveDirectory: join(scratch, 'inbox'),
      stateDirectory: join(scratch, state),
      inviteTtlMs: 60_000,
      downloadIdleTimeoutMs: 500,
      presenceGraceMs: 50,
      webRoot: join(scratch, 'web'),
      benchLog: undefined,
      files: [],
      remote: { signalUrl, pageUrl: PAGE },
    },
    {
      clipboard: new MemoryClipboard(''),
      host,
      interfaces: new StaticInterfaces([lan('en0', '127.0.0.1')]),
      announcer: new RecordingAnnouncer(),
    },
  );
};

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'skiff-remote-'));
  const webRoot = join(scratch, 'web');
  await mkdir(webRoot);
  await writeFile(join(webRoot, 'index.html'), '<h1>skiff</h1>');
  relay = await startSignalRelay();
  skiff = await launch(relay.url, 'state');
});

afterEach(async () => {
  await skiff.close();
  await relay.close();
  await rm(scratch, { recursive: true, force: true });
});

const createPeer = (config: { iceServers: unknown[] }): PeerLike =>
  new RTCPeerConnection(config as never) as unknown as PeerLike;

const remoteInvite = async () => {
  const view = await skiff.presentInvite.execute();
  const invite = parseRemoteInvite(new URL(view?.remoteUrl ?? PAGE).hash);
  if (!invite) {
    throw new Error('The invite has no remote link.');
  }
  await vi.waitFor(() => {
    expect(relay.hostReady(invite.hostId)).toBe(true);
  });
  return invite;
};

describe('remote mode', () => {
  it('registers a phone that scanned the remote QR code', async () => {
    const invite = await remoteInvite();

    const joined = await joinHost({
      signalUrl: relay.url,
      hostId: invite.hostId,
      secret: invite.secret,
      userAgent: GALAXY,
      createPeer,
      timeoutMs: 10_000,
    });

    expect(joined.credentials?.remoteKey).toEqual(expect.any(String));
    expect(joined.credentials?.deviceSecret).toEqual(expect.any(String));
    const devices = hostEvents
      .filter((event) => event.type === 'devices-changed')
      .at(-1);
    expect(
      devices?.type === 'devices-changed' && devices.devices.map((d) => d.name),
    ).toEqual(['Android phone']);
    joined.secure.close();
  });

  it('lets a remembered phone come back without a QR code', async () => {
    const invite = await remoteInvite();
    const first = await joinHost({
      signalUrl: relay.url,
      hostId: invite.hostId,
      secret: invite.secret,
      userAgent: GALAXY,
      createPeer,
      timeoutMs: 10_000,
    });
    first.secure.close();

    const again = await joinHost({
      signalUrl: relay.url,
      hostId: invite.hostId,
      secret: first.credentials?.remoteKey ?? '',
      deviceSecret: first.credentials?.deviceSecret ?? '',
      userAgent: GALAXY,
      createPeer,
      timeoutMs: 10_000,
    });

    expect(again.credentials).toBeUndefined();
    again.secure.close();
  });

  it('answers a ping with a pong that echoes its payload', async () => {
    const invite = await remoteInvite();
    const joined = await joinHost({
      signalUrl: relay.url,
      hostId: invite.hostId,
      secret: invite.secret,
      userAgent: GALAXY,
      createPeer,
      timeoutMs: 10_000,
    });

    try {
      const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      joined.secure.send({ type: FRAME_TYPES.ping, stream: 0, payload });
      const pong = await joined.secure.frames.next(5000);

      expect(pong.type).toBe(FRAME_TYPES.pong);
      expect([...pong.payload]).toEqual([...payload]);
    } finally {
      joined.secure.close();
    }
  });

  it('ignores a phone with a secret the Mac does not know', async () => {
    const invite = await remoteInvite();

    await expect(
      joinHost({
        signalUrl: relay.url,
        hostId: invite.hostId,
        secret: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
        userAgent: GALAXY,
        createPeer,
        timeoutMs: 2000,
      }),
    ).rejects.toThrow();
  });

  it('keeps serving the LAN when the signaling server is down', async () => {
    const down = await startSignalRelay();
    await down.close();

    const offline = await launch(down.url, 'offline-state');

    try {
      const view = await offline.presentInvite.execute();
      expect(view?.url).toEqual(expect.any(String));
      expect(view?.remoteUrl).toEqual(expect.any(String));
      await vi.waitFor(() => {
        expect(hostEvents.some((event) => event.type === 'error')).toBe(true);
      });
    } finally {
      await offline.close();
    }
  });

  it('starts without waiting for a signaling server that never answers', async () => {
    const silent = new WebSocketServer({ port: 0, host: '127.0.0.1' });
    await new Promise((resolve) => silent.once('listening', resolve));
    const { port } = silent.address() as AddressInfo;

    try {
      const started = Date.now();
      const stuck = await launch(
        `ws://127.0.0.1:${String(port)}`,
        'silent-state',
      );
      try {
        expect(Date.now() - started).toBeLessThan(1000);
        const view = await stuck.presentInvite.execute();
        expect(view?.url).toEqual(expect.any(String));
      } finally {
        await stuck.close();
      }
    } finally {
      for (const client of silent.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => {
        silent.close(() => {
          resolve();
        });
      });
    }
  }, 3000);

  it('keeps serving the LAN when remote.json holds a broken host secret', async () => {
    await mkdir(join(scratch, 'broken-state'));
    await writeFile(
      join(scratch, 'broken-state', 'remote.json'),
      JSON.stringify({ hostSecret: '%%%', devices: [] }),
    );

    const broken = await launch(relay.url, 'broken-state');

    try {
      const view = await broken.presentInvite.execute();
      expect(view?.url).toEqual(expect.any(String));
      expect(view?.remoteUrl).toBeUndefined();
      expect(hostEvents.some((event) => event.type === 'error')).toBe(true);
    } finally {
      await broken.close();
    }
  });
});
