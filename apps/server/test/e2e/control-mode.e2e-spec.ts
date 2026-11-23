import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { hostEventSchema, type HostEvent } from '@localdrop/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ENTRIES = [
  [
    'compiled CLI',
    fileURLToPath(new URL('../../dist/main.js', import.meta.url)),
  ],
  [
    'bundled server',
    fileURLToPath(
      new URL('../../bundle/localdrop-server.mjs', import.meta.url),
    ),
  ],
] as const;

let scratch: string;

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'localdrop-control-'));
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

const startControlMode = (entry: string) => {
  const child = spawn(
    process.execPath,
    [
      entry,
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
  const waitFor = async (type: HostEvent['type']): Promise<HostEvent> => {
    for (;;) {
      const found = events.find((event) => event.type === type);
      if (found) return found;
      await new Promise<void>((resolve) => waiters.push(resolve));
    }
  };
  const exited = new Promise<number | null>((resolve) => {
    child.once('exit', resolve);
  });
  return { child, waitFor, exited };
};

describe.each(ENTRIES)('localdrop --control (%s)', (_label, entry) => {
  it('speaks JSON lines and exits when the app closes stdin', async () => {
    const source = join(scratch, 'clip.mov');
    await writeFile(source, 'movie');
    const { child, waitFor, exited } = startControlMode(entry);

    expect(await waitFor('ready')).toMatchObject({ type: 'ready' });
    child.stdin.write(
      `${JSON.stringify({ command: 'offer', path: source })}\n`,
    );
    child.stdin.write('nonsense\n');

    expect(await waitFor('outbox-changed')).toMatchObject({
      items: [expect.objectContaining({ name: 'clip.mov', size: 5 })],
    });
    expect(await waitFor('error')).toMatchObject({
      message: 'Unknown command: nonsense',
    });

    child.stdin.end();
    expect(await exited).toBe(0);
  });
});
