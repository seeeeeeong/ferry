import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { HostEvent } from '@skiff/contract';
import { joinHost, parseRemoteInvite, type PeerLike } from '@skiff/remote';
import { RTCPeerConnection } from 'node-datachannel/polyfill';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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
      expect(hostEvents.some((event) => event.type === 'error')).toBe(true);
    } finally {
      await offline.close();
    }
  });
});
