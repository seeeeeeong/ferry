import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  HOST_TOKEN_FRAGMENT,
  hostStateSchema,
  ROUTES,
  STAGING_NAME_HEADER,
  STAGING_TARGET_HEADER,
} from '@skiff/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startSkiff, type Skiff } from '../../src/main.js';
import { lan, MemoryClipboard, StaticInterfaces } from '../support/fakes.js';

interface Harness {
  readonly skiff: Skiff;
  readonly base: string;
  readonly scratch: string;
  readonly token: string;
}

let harness: Harness;

beforeEach(async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'skiff-host-'));
  const webRoot = join(scratch, 'web');
  await mkdir(webRoot);
  await writeFile(join(webRoot, 'host.html'), '<h1>host</h1>');
  await writeFile(join(webRoot, 'index.html'), '<h1>phone</h1>');
  const skiff = await startSkiff(
    {
      host: '0.0.0.0',
      ports: [0],
      announceName: false,
      receiveDirectory: join(scratch, 'inbox'),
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
      clipboard: new MemoryClipboard(''),
      interfaces: new StaticInterfaces([lan('en0', '127.0.0.1')]),
    },
  );
  const token =
    new URL(skiff.hostUrl).hash.replace(`#${HOST_TOKEN_FRAGMENT}=`, '') || '';
  harness = {
    skiff,
    base: `http://127.0.0.1:${String(skiff.port)}`,
    scratch,
    token,
  };
});

afterEach(async () => {
  await harness.skiff.close();
  await rm(harness.scratch, { recursive: true, force: true });
});

const signIn = async (): Promise<string> => {
  const response = await fetch(`${harness.base}${ROUTES.hostSession}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: harness.token }),
  });
  expect(response.status).toBe(204);
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
};

const command = (cookie: string, body: unknown) =>
  fetch(`${harness.base}${ROUTES.hostCommands}`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const stateOf = async (cookie: string) =>
  hostStateSchema.parse(
    await (
      await fetch(`${harness.base}${ROUTES.hostState}`, { headers: { cookie } })
    ).json(),
  );

const lanAddress = (): string | undefined =>
  Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address;

describe('host API', () => {
  it('opens only with the token from the host link', async () => {
    const before = await fetch(`${harness.base}${ROUTES.hostState}`);
    const wrong = await fetch(`${harness.base}${ROUTES.hostSession}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'guess' }),
    });
    const cookie = await signIn();
    const page = await fetch(`${harness.base}${ROUTES.hostPage}`);

    expect(harness.skiff.hostUrl).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/host\.html#t=.+/,
    );
    expect(before.status).toBe(403);
    expect(wrong.status).toBe(403);
    expect(cookie).toMatch(/^skiff-host=/);
    expect(page.status).toBe(200);
    expect(await stateOf(cookie)).toMatchObject({
      port: harness.skiff.port,
      invite: { status: 'pending' },
    });
  });

  it('runs host commands and reports what went wrong', async () => {
    const cookie = await signIn();
    const source = join(harness.scratch, 'notes.txt');
    await writeFile(source, 'notes');

    const offered = await command(cookie, { command: 'offer', path: source });
    const unknown = await command(cookie, { command: 'forget', id: 'nope' });
    const nonsense = await command(cookie, { command: 'explode' });

    expect(offered.status).toBe(204);
    expect((await stateOf(cookie)).outbox).toMatchObject([
      { name: 'notes.txt', receivedBy: [] },
    ]);
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toEqual({
      message: 'No remembered device has the id nope.',
    });
    expect(nonsense.status).toBe(400);
  });

  it('offers a file the browser sent, copied into the staging folder', async () => {
    const cookie = await signIn();

    const response = await fetch(`${harness.base}${ROUTES.hostStaging}`, {
      method: 'POST',
      headers: {
        cookie,
        'content-type': 'application/octet-stream',
        [STAGING_NAME_HEADER]: encodeURIComponent('견적서.pdf'),
        [STAGING_TARGET_HEADER]: 'd1',
      },
      body: 'pdf bytes',
    });

    expect(response.status).toBe(204);
    expect((await stateOf(cookie)).outbox).toMatchObject([
      { name: '견적서.pdf', size: 9, target: 'd1' },
    ]);
  });

  it('streams host events and draws the invite as a QR code', async () => {
    const cookie = await signIn();
    const events = await fetch(`${harness.base}${ROUTES.hostEvents}`, {
      headers: { cookie },
    });
    const reader = events.body?.getReader();
    await reader?.read();

    await harness.skiff.presentInvite.execute();
    const chunk = new TextDecoder().decode((await reader?.read())?.value);
    await reader?.cancel();
    const qr = await fetch(`${harness.base}${ROUTES.hostQr}`, {
      headers: { cookie },
    });

    expect(chunk).toContain('"type":"invite"');
    expect(qr.headers.get('content-type')).toContain('image/svg+xml');
    expect(await qr.text()).toContain('<svg');
  });

  it('keeps a phone cookie out of the host API', async () => {
    const view = await harness.skiff.presentInvite.execute();
    const joined = await fetch(view?.url ?? '', { redirect: 'manual' });
    const phone = joined.headers.get('set-cookie')?.split(';')[0] ?? '';

    const response = await fetch(`${harness.base}${ROUTES.hostState}`, {
      headers: { cookie: phone },
    });

    expect(response.status).toBe(403);
  });

  it.runIf(lanAddress())(
    'refuses the host API from another machine',
    async () => {
      const cookie = await signIn();
      const outside = `http://${lanAddress() ?? ''}:${String(harness.skiff.port)}`;

      const page = await fetch(`${outside}${ROUTES.hostPage}`);
      const api = await fetch(`${outside}${ROUTES.hostState}`, {
        headers: { cookie },
      });

      expect(page.status).toBe(403);
      expect(api.status).toBe(403);
    },
  );
});
