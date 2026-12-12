import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { benchSourcePath, ROUTES } from '@skiff/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startSkiff, type Skiff } from '../../src/main.js';
import { lan, MemoryClipboard, StaticInterfaces } from '../support/fakes.js';
import { uploadWhole } from '../support/upload-client.js';

interface Harness {
  readonly skiff: Skiff;
  readonly base: string;
  readonly scratch: string;
  readonly csv: string;
}

let harness: Harness;

beforeEach(async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'skiff-bench-'));
  await mkdir(join(scratch, 'web'));
  const csv = join(scratch, 'bench.csv');
  const skiff = await startSkiff(
    {
      host: '127.0.0.1',
      ports: [0],
      announceName: false,
      receiveDirectory: join(scratch, 'inbox'),
      stateDirectory: join(scratch, 'state'),
      inviteTtlMs: 60_000,
      downloadIdleTimeoutMs: 60_000,
      presenceGraceMs: 50,
      webRoot: join(scratch, 'web'),
      benchLog: csv,
      remote: undefined,
      files: [],
    },
    {
      clipboard: new MemoryClipboard(''),
      interfaces: new StaticInterfaces([lan('en0', '127.0.0.1')]),
    },
  );
  harness = { skiff, base: `http://127.0.0.1:${skiff.port}`, scratch, csv };
});

afterEach(async () => {
  await harness.skiff.close();
  await rm(harness.scratch, { recursive: true, force: true });
});

const joinWithInvite = async (): Promise<string> => {
  const view = await harness.skiff.presentInvite.execute();
  const response = await fetch(view?.url ?? '', { redirect: 'manual' });
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
};

const csvRows = async (count: number): Promise<string[]> => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const rows = await readFile(harness.csv, 'utf8')
      .then((text) => text.trim().split('\n').slice(1))
      .catch(() => []);
    if (rows.length >= count) {
      return rows;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Expected ${String(count)} CSV rows`);
};

describe('speed measurement', () => {
  it('needs the invite like every other route', async () => {
    const response = await fetch(`${harness.base}${ROUTES.benchSink}`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: new Uint8Array(10),
    });

    expect(response.status).toBe(401);
  });

  it('discards an upload and records how fast it arrived', async () => {
    const cookie = await joinWithInvite();
    const bytes = 3 * 1024 * 1024;

    const response = await fetch(`${harness.base}${ROUTES.benchSink}`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/octet-stream' },
      body: new Uint8Array(bytes),
    });

    expect(await response.json()).toMatchObject({ bytes });
    const [row] = await csvRows(1);
    expect(row).toMatch(new RegExp(`,phone-to-mac,probe,${String(bytes)},`));
  });

  it('streams the requested number of bytes and records the download', async () => {
    const cookie = await joinWithInvite();

    const response = await fetch(`${harness.base}${benchSourcePath(5000)}`, {
      headers: { cookie },
    });

    expect((await response.arrayBuffer()).byteLength).toBe(5000);
    const [row] = await csvRows(1);
    expect(row).toMatch(/,mac-to-phone,probe,5000,/);
  });

  it('records real uploads as file rows', async () => {
    const cookie = await joinWithInvite();

    await uploadWhole({ base: harness.base, cookie }, 'clip.mov', '12345');

    const [row] = await csvRows(1);
    expect(row).toMatch(/,phone-to-mac,file,5,.*"clip\.mov"$/);
  });
});
