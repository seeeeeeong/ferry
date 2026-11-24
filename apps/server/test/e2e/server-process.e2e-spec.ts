import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import {
  downloadPath,
  hostEventSchema,
  INVITE_TOKEN_PARAM,
  joinPath,
  ROUTES,
  type HostEvent,
} from '@ferry/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { uploadWhole } from '../support/upload-client.js';

interface Entry {
  readonly command: string;
  readonly prefix: readonly string[];
}

const script = (path: string): Entry => ({
  command: process.execPath,
  prefix: [fileURLToPath(new URL(path, import.meta.url))],
});

const ENTRIES: (readonly [string, Entry])[] = [
  ['compiled CLI', script('../../dist/main.js')],
  ['bundled server', script('../../bundle/ferry-server.mjs')],
  ...(process.env.FERRY_BINARY
    ? [
        [
          'standalone binary',
          { command: process.env.FERRY_BINARY, prefix: [] },
        ] as const,
      ]
    : []),
];

let scratch: string;

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'ferry-process-'));
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

const startServer = (entry: Entry) => {
  const child = spawn(
    entry.command,
    [
      ...entry.prefix,
      '--control',
      '--dir',
      join(scratch, 'inbox'),
      '--web-root',
      scratch,
    ],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  const events: HostEvent[] = [];
  const waiters: (() => void)[] = [];
  createInterface({ input: child.stdout }).on('line', (line) => {
    events.push(hostEventSchema.parse(JSON.parse(line)));
    for (const wake of waiters.splice(0)) wake();
  });
  const waitFor = async <T extends HostEvent['type']>(
    type: T,
  ): Promise<Extract<HostEvent, { type: T }>> => {
    for (;;) {
      const found = events.findLast((event) => event.type === type);
      if (found) return found as Extract<HostEvent, { type: T }>;
      await new Promise<void>((resolve) => waiters.push(resolve));
    }
  };
  const exited = new Promise<number | null>((resolve) => {
    child.once('exit', resolve);
  });
  return { child, waitFor, exited };
};

const joinLocally = async (
  base: string,
  inviteUrl: string,
): Promise<string> => {
  const token = new URL(inviteUrl).searchParams.get(INVITE_TOKEN_PARAM) ?? '';
  const response = await fetch(`${base}${joinPath(token)}`, {
    redirect: 'manual',
  });
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
};

describe.each(ENTRIES)('ferry server process (%s)', (_label, entry) => {
  it('serves the phone over HTTP and obeys the app over stdin', async () => {
    const source = join(scratch, 'clip.mov');
    await writeFile(source, 'movie');
    const { child, waitFor, exited } = startServer(entry);

    const ready = await waitFor('ready');
    const base = `http://127.0.0.1:${String(ready.port)}`;
    const cookie = await joinLocally(base, (await waitFor('invite')).url);
    child.stdin.write(
      `${JSON.stringify({ command: 'offer', path: source })}\n`,
    );
    child.stdin.write('nonsense\n');
    const offered = await waitFor('outbox-changed');
    const download = await fetch(
      `${base}${downloadPath(offered.items[0]?.id ?? '')}`,
      { headers: { cookie } },
    );
    const upload = await uploadWhole({ base, cookie }, '여행.txt', 'hello');

    expect((await fetch(`${base}${ROUTES.outbox}`)).status).toBe(401);
    expect(await download.text()).toBe('movie');
    expect(upload.saved).toEqual({ name: '여행.txt', size: 5 });
    expect(await readFile(join(scratch, 'inbox', '여행.txt'), 'utf8')).toBe(
      'hello',
    );
    expect(await waitFor('error')).toMatchObject({
      message: 'Unknown command: nonsense',
    });

    child.stdin.end();
    expect(await exited).toBe(0);
  });
});
