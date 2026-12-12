import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  accessStateSchema,
  downloadPath,
  handoffSchema,
  helloSchema,
  outboxSchema,
  ROUTES,
  type HostEvent,
  type ServerEvent,
  viewPath,
} from '@skiff/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EventStream } from '../../src/common/events/event-stream.js';
import { startSkiff, type Skiff } from '../../src/main.js';
import {
  lan,
  MemoryClipboard,
  RecordingAnnouncer,
  StaticInterfaces,
} from '../support/fakes.js';
import { startUpload, uploadWhole } from '../support/upload-client.js';

interface Harness {
  readonly skiff: Skiff;
  readonly base: string;
  readonly inbox: string;
  readonly scratch: string;
  readonly clipboard: MemoryClipboard;
  readonly hostEvents: HostEvent[];
}

let harness: Harness;

beforeEach(async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'skiff-e2e-'));
  const webRoot = join(scratch, 'web');
  const inbox = join(scratch, 'inbox');
  await mkdir(webRoot);
  await writeFile(join(webRoot, 'index.html'), '<h1>skiff</h1>');
  const clipboard = new MemoryClipboard('from the mac');
  const host = new EventStream<HostEvent>();
  const hostEvents: HostEvent[] = [];
  host.subscribe((event) => hostEvents.push(event));
  const skiff = await startSkiff(
    {
      host: '127.0.0.1',
      ports: [0],
      announceName: false,
      receiveDirectory: inbox,
      stateDirectory: join(scratch, 'state'),
      inviteTtlMs: 60_000,
      downloadIdleTimeoutMs: 500,
      presenceGraceMs: 50,
      webRoot,
      benchLog: undefined,
      remote: undefined,
      files: [],
    },
    {
      clipboard,
      host,
      interfaces: new StaticInterfaces([lan('en0', '127.0.0.1')]),
      announcer: new RecordingAnnouncer(),
    },
  );
  harness = {
    skiff,
    base: `http://127.0.0.1:${skiff.port}`,
    inbox,
    scratch,
    clipboard,
    hostEvents,
  };
});

afterEach(async () => {
  await harness.skiff.close();
  await rm(harness.scratch, { recursive: true, force: true });
});

const joinWithInvite = async (): Promise<string> => {
  const view = await harness.skiff.presentInvite.execute();
  const response = await fetch(view?.url ?? '', { redirect: 'manual' });
  expect(response.status).toBe(302);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  expect(cookie).toMatch(/^skiff=/);
  return cookie ?? '';
};

const statusWithHost = (path: string, host: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const outgoing = httpRequest(
      `${harness.base}${path}`,
      { headers: { host } },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    outgoing.on('error', reject);
    outgoing.end();
  });

const getWithHost = (
  url: URL,
  host: string,
): Promise<{ status: number; cookie: string }> =>
  new Promise((resolve, reject) => {
    const outgoing = httpRequest(
      `${harness.base}${url.pathname}${url.search}`,
      { headers: { host } },
      (response) => {
        response.resume();
        resolve({
          status: response.statusCode ?? 0,
          cookie: response.headers['set-cookie']?.[0]?.split(';')[0] ?? '',
        });
      },
    );
    outgoing.on('error', reject);
    outgoing.end();
  });

const stallDownload = (
  path: string,
  cookie: string,
  pauseMs: number,
): Promise<number> =>
  new Promise((resolve, reject) => {
    let received = 0;
    const socket = connect(harness.skiff.port, '127.0.0.1', () => {
      socket.write(
        `GET ${path} HTTP/1.1\r\nhost: 127.0.0.1\r\ncookie: ${cookie}\r\n\r\n`,
      );
    });
    socket.once('data', () => {
      socket.pause();
      setTimeout(() => socket.resume(), pauseMs);
    });
    socket.on('data', (chunk: Buffer) => {
      received += chunk.byteLength;
    });
    socket.once('close', () => {
      resolve(received);
    });
    socket.once('error', reject);
  });

const uploadFrom = (origin: string, cookie: string): Promise<Response> =>
  startUpload(
    { base: harness.base, cookie, origin },
    { name: 'note.txt', size: 7 },
  );

describe('skiff over HTTP', () => {
  it('turns away a phone that has not scanned the invite', async () => {
    const page = await fetch(`${harness.base}/`);
    const api = await fetch(`${harness.base}${ROUTES.outbox}`);
    const forged = await fetch(`${harness.base}/join?t=guess`);
    const access = await fetch(`${harness.base}${ROUTES.access}`);

    expect(page.status).toBe(200);
    expect(api.status).toBe(401);
    expect(forged.status).toBe(403);
    expect(await access.json()).toEqual({ state: 'none' });
  });

  it('sets a session cookie the browser keeps when the camera app opens the invite', async () => {
    const view = await harness.skiff.presentInvite.execute();

    const response = await fetch(view?.url ?? '', { redirect: 'manual' });

    expect(response.headers.get('set-cookie')).toMatch(
      /^skiff=[^;]+; Max-Age=34560000; Path=\/; HttpOnly; SameSite=Lax$/,
    );
  });

  it('serves the page after the invite is redeemed', async () => {
    const cookie = await joinWithInvite();

    const page = await fetch(`${harness.base}/`, { headers: { cookie } });

    expect(page.status).toBe(200);
    expect(await page.text()).toContain('skiff');
    expect(harness.hostEvents.map((event) => event.type)).toEqual([
      'ready',
      'devices-changed',
      'invite',
      'devices-changed',
    ]);
  });

  it('tells the phone which folder receives its files', async () => {
    const cookie = await joinWithInvite();

    const response = await fetch(`${harness.base}${ROUTES.receiveFolder}`, {
      headers: { cookie },
    });

    expect(await response.json()).toEqual({ name: 'inbox' });
  });

  it('saves uploads under free names, Korean names included', async () => {
    const target = { base: harness.base, cookie: await joinWithInvite() };

    const first = await uploadWhole(target, '여행 사진.jpg', 'first');
    const second = await uploadWhole(target, '여행 사진.jpg', 'second');

    expect(first.saved).toEqual({ name: '여행 사진.jpg', size: 5 });
    expect(second.saved).toEqual({ name: '여행 사진 (1).jpg', size: 6 });
    expect(
      await readFile(join(harness.inbox, '여행 사진 (1).jpg'), 'utf8'),
    ).toBe('second');
  });

  it('lets the phone download what the laptop offers', async () => {
    const cookie = await joinWithInvite();
    const source = join(harness.scratch, '보고서.pdf');
    await writeFile(source, 'pdf bytes');
    const item = await harness.skiff.offerFile.execute({ path: source });

    const list = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });
    const download = await fetch(`${harness.base}${downloadPath(item.id)}`, {
      headers: { cookie },
    });
    const missing = await fetch(`${harness.base}${downloadPath('nope')}`, {
      headers: { cookie },
    });

    expect(outboxSchema.parse(await list.json()).items).toHaveLength(1);
    expect(download.headers.get('content-disposition')).toContain(
      "filename*=UTF-8''%EB%B3%B4%EA%B3%A0%EC%84%9C.pdf",
    );
    expect(await download.text()).toBe('pdf bytes');
    expect(missing.status).toBe(404);
  });

  it('opens a PDF in the browser for phones that cannot download it', async () => {
    const cookie = await joinWithInvite();
    const source = join(harness.scratch, '보고서.pdf');
    await writeFile(source, '%PDF-1.4 bytes');
    const item = await harness.skiff.offerFile.execute({ path: source });

    const view = await fetch(`${harness.base}${viewPath(item.id)}`, {
      headers: { cookie },
    });
    const part = await fetch(`${harness.base}${viewPath(item.id)}`, {
      headers: { cookie, range: 'bytes=0-3' },
    });
    const outsider = await fetch(`${harness.base}${viewPath(item.id)}`);

    expect(view.status).toBe(200);
    expect(view.headers.get('content-type')).toBe('application/pdf');
    expect(view.headers.get('content-disposition')).toMatch(/^inline; /);
    expect(view.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await view.text()).toBe('%PDF-1.4 bytes');
    expect(part.status).toBe(206);
    expect(await part.text()).toBe('%PDF');
    expect(outsider.status).toBe(401);
    expect(harness.hostEvents.map((event) => event.type)).not.toContain(
      'download-finished',
    );
  });

  it('refuses to open a file that could run script in the page', async () => {
    const cookie = await joinWithInvite();
    const source = join(harness.scratch, 'page.html');
    await writeFile(source, '<script>alert(1)</script>');
    const item = await harness.skiff.offerFile.execute({ path: source });

    const view = await fetch(`${harness.base}${viewPath(item.id)}`, {
      headers: { cookie },
    });
    const missing = await fetch(`${harness.base}${viewPath('nope')}`, {
      headers: { cookie },
    });

    expect(view.status).toBe(415);
    expect(await view.text()).not.toContain('<script>');
    expect(missing.status).toBe(404);
  });

  it('closes a download the phone stopped reading so the file is let go', async () => {
    const cookie = await joinWithInvite();
    const size = 64 * 1024 * 1024;
    const source = join(harness.scratch, 'big.zip');
    await writeFile(source, Buffer.alloc(size));
    const item = await harness.skiff.offerFile.execute({ path: source });

    const received = await stallDownload(downloadPath(item.id), cookie, 2_000);

    expect(received).toBeLessThan(size);
    expect(harness.hostEvents.map((event) => event.type)).not.toContain(
      'download-finished',
    );
  });

  it('copies text both ways through the clipboard', async () => {
    const cookie = await joinWithInvite();
    const headers = { cookie, 'content-type': 'application/json' };

    const sent = await fetch(`${harness.base}${ROUTES.text}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: '안녕 from the phone' }),
    });
    const empty = await fetch(`${harness.base}${ROUTES.text}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: '' }),
    });

    expect(sent.status).toBe(204);
    expect(empty.status).toBe(400);
    expect(harness.clipboard.text).toBe('안녕 from the phone');
    const shared = await fetch(`${harness.base}${ROUTES.clipboard}`, {
      headers: { cookie },
    });
    expect(await shared.json()).toEqual({ text: '안녕 from the phone' });
  });

  it('pushes outbox changes to the phone as server-sent events', async () => {
    const cookie = await joinWithInvite();
    const response = await fetch(`${harness.base}${ROUTES.events}`, {
      headers: { cookie },
    });
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    await reader?.read();

    const source = join(harness.scratch, 'clip.mov');
    await writeFile(source, 'movie');
    await harness.skiff.offerFile.execute({ path: source });
    const chunk = await reader?.read();
    await reader?.cancel();

    const data = decoder
      .decode(chunk?.value)
      .replace(/^data: /, '')
      .trim();
    const event = JSON.parse(data) as ServerEvent;
    expect(event).toEqual({ type: 'outbox-changed' });
  });

  it('tells the host when a download finishes and when an offer is withdrawn', async () => {
    const cookie = await joinWithInvite();
    const source = join(harness.scratch, 'notes.txt');
    await writeFile(source, 'notes');
    const item = await harness.skiff.offerFile.execute({ path: source });

    await (
      await fetch(`${harness.base}${downloadPath(item.id)}`, {
        headers: { cookie },
      })
    ).text();
    harness.skiff.withdrawOffer.execute(item.id);
    const list = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });

    expect(harness.hostEvents).toContainEqual(
      expect.objectContaining({
        type: 'download-finished',
        name: 'notes.txt',
        size: 5,
      }),
    );
    expect(harness.hostEvents.at(-1)).toEqual({
      type: 'outbox-changed',
      items: [],
    });
    expect(outboxSchema.parse(await list.json()).items).toEqual([]);
  });
});

describe('remembered devices', () => {
  const devicesOf = (event: HostEvent | undefined) =>
    event?.type === 'devices-changed' ? event.devices : [];

  const latestDevices = () =>
    devicesOf(
      harness.hostEvents.findLast((event) => event.type === 'devices-changed'),
    );

  const waitUntil = async (check: () => boolean): Promise<void> => {
    for (let tries = 0; tries < 100 && !check(); tries++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(check()).toBe(true);
  };

  const openEvents = async (cookie: string) => {
    const response = await fetch(`${harness.base}${ROUTES.events}`, {
      headers: { cookie },
    });
    const reader = response.body?.getReader();
    await reader?.read();
    return reader;
  };

  it('lets an invite link join only once', async () => {
    const view = await harness.skiff.presentInvite.execute();

    const first = await fetch(view?.url ?? '', { redirect: 'manual' });
    const again = await fetch(view?.url ?? '', { redirect: 'manual' });

    expect(first.status).toBe(302);
    expect(again.status).toBe(403);
  });

  it('shows a file offered to one device to that device only', async () => {
    const mine = await joinWithInvite();
    const other = await joinWithInvite();
    const target = latestDevices().find((device) => device.name === 'Browser');
    const source = join(harness.scratch, 'only-you.txt');
    await writeFile(source, 'secret');
    const item = await harness.skiff.offerFile.execute({
      path: source,
      target: target?.id ?? '',
    });

    const listOf = async (cookie: string) =>
      outboxSchema.parse(
        await (
          await fetch(`${harness.base}${ROUTES.outbox}`, {
            headers: { cookie },
          })
        ).json(),
      ).items;
    const stolen = await fetch(`${harness.base}${downloadPath(item.id)}`, {
      headers: { cookie: other },
    });

    expect(await listOf(mine)).toHaveLength(1);
    expect(await listOf(other)).toEqual([]);
    expect(stolen.status).toBe(404);
  });

  it('tells the host when a phone comes online and goes away', async () => {
    const cookie = await joinWithInvite();

    const reader = await openEvents(cookie);
    await waitUntil(() => latestDevices()[0]?.state === 'online');
    await reader?.cancel();

    await waitUntil(() => latestDevices()[0]?.state === 'offline');
  });

  it('forgets a device, closing its stream and refusing its cookie', async () => {
    const cookie = await joinWithInvite();
    const reader = await openEvents(cookie);
    const id = latestDevices()[0]?.id ?? '';

    harness.skiff.forgetDevice.execute(id);
    const ended = await reader?.read();
    const refused = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });

    expect(ended?.done).toBe(true);
    expect(refused.status).toBe(401);
    expect(latestDevices()).toEqual([]);
  });
});

describe('asking the Mac for access without a QR code', () => {
  const askForAccess = async () => {
    const response = await fetch(`${harness.base}${ROUTES.access}`, {
      method: 'POST',
      headers: { origin: harness.base },
    });
    return {
      body: accessStateSchema.parse(await response.json()),
      cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '',
    };
  };

  const pendingDevice = () => {
    const event = harness.hostEvents.findLast(
      (candidate) => candidate.type === 'devices-changed',
    );
    return event?.type === 'devices-changed'
      ? event.devices.find((device) => device.state === 'pending')
      : undefined;
  };

  it('waits with a code until the Mac approves the device', async () => {
    const { body, cookie } = await askForAccess();
    const waiting = pendingDevice();
    const blocked = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });

    harness.skiff.answerAccessRequest.approve(waiting?.id ?? '');
    const state = await fetch(`${harness.base}${ROUTES.access}`, {
      headers: { cookie },
    });
    const allowed = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });

    expect(body).toEqual({ state: 'pending', code: waiting?.code });
    expect(waiting?.code).toMatch(/^\d{4}$/);
    expect(blocked.status).toBe(401);
    expect(await state.json()).toEqual({ state: 'approved' });
    expect(allowed.status).toBe(200);
  });

  it('turns a declined device away', async () => {
    const { cookie } = await askForAccess();

    harness.skiff.answerAccessRequest.decline(pendingDevice()?.id ?? '');
    const state = await fetch(`${harness.base}${ROUTES.access}`, {
      headers: { cookie },
    });

    expect(await state.json()).toEqual({ state: 'declined' });
  });

  it('moves a phone from the IP address to skiff.local', async () => {
    const cookie = await joinWithInvite();
    const authority = `skiff.local:${String(harness.skiff.port)}`;
    const hello = helloSchema.parse(
      await (
        await fetch(`${harness.base}${ROUTES.hello}`, { headers: { cookie } })
      ).json(),
    );
    const handoff = handoffSchema.parse(
      await (
        await fetch(`${harness.base}${ROUTES.handoff}`, {
          method: 'POST',
          headers: { cookie, origin: harness.base },
        })
      ).json(),
    );

    const moved = await getWithHost(new URL(handoff.url), authority);
    const old = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie },
    });
    const fresh = await fetch(`${harness.base}${ROUTES.outbox}`, {
      headers: { cookie: moved.cookie },
    });

    expect(hello).toMatchObject({
      deviceName: 'Browser',
      localUrl: `http://${authority}`,
    });
    expect(moved.status).toBe(302);
    expect(old.status).toBe(401);
    expect(fresh.status).toBe(200);
  });
});

describe('skiff against other sites', () => {
  it('needs the invite even for requests from the Mac itself', async () => {
    const response = await fetch(`${harness.base}${ROUTES.clipboard}`);

    expect(response.status).toBe(401);
  });

  it('refuses host names that DNS rebinding could point at the Mac', async () => {
    const port = String(harness.skiff.port);

    expect(
      await statusWithHost(ROUTES.clipboard, `attacker.example:${port}`),
    ).toBe(403);
    expect(await statusWithHost('/join?t=x', `attacker.example:${port}`)).toBe(
      403,
    );
    expect(await statusWithHost(ROUTES.clipboard, `127.0.0.1:${port}`)).toBe(
      401,
    );
    expect(await statusWithHost(ROUTES.clipboard, `skiff.local:${port}`)).toBe(
      401,
    );
    expect(
      await statusWithHost(ROUTES.clipboard, `skiff.local.evil:${port}`),
    ).toBe(403);
  });

  it('refuses uploads sent from another origin', async () => {
    const cookie = await joinWithInvite();

    const foreign = await uploadFrom('http://attacker.example', cookie);
    const own = await uploadFrom(harness.base, cookie);

    expect(foreign.status).toBe(403);
    expect(own.status).toBe(200);
  });
});

describe('choosing a port', () => {
  it('falls back to a free port when the preferred one is taken', async () => {
    const taken = harness.skiff.port;
    const second = await startSkiff(
      {
        host: '127.0.0.1',
        ports: [taken, 0],
        announceName: false,
        receiveDirectory: join(harness.scratch, 'second-inbox'),
        stateDirectory: join(harness.scratch, 'second-state'),
        inviteTtlMs: 60_000,
        downloadIdleTimeoutMs: 500,
        presenceGraceMs: 50,
        webRoot: undefined,
        benchLog: undefined,
        remote: undefined,
        files: [],
      },
      { clipboard: new MemoryClipboard('') },
    );

    expect(second.port).not.toBe(taken);
    await second.close();
  });
});
