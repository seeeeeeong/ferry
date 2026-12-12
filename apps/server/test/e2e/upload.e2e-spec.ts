import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { uploadPath } from '@skiff/contract';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startSkiff, type Skiff } from '../../src/main.js';
import { lan, MemoryClipboard, StaticInterfaces } from '../support/fakes.js';
import {
  readChunk,
  readState,
  sendChunk,
  startUpload,
  type UploadTarget,
} from '../support/upload-client.js';

let skiff: Skiff;
let scratch: string;
let inbox: string;
let target: UploadTarget;
let clipboard: MemoryClipboard;
let sleep: { starts: number; stops: number };

const bytesOf = (text: string): Uint8Array<ArrayBuffer> =>
  new TextEncoder().encode(text);

const launch = async (): Promise<void> => {
  skiff = await startSkiff(
    {
      host: '127.0.0.1',
      ports: [0],
      announceName: false,
      receiveDirectory: inbox,
      stateDirectory: join(scratch, 'state'),
      inviteTtlMs: 60_000,
      downloadIdleTimeoutMs: 60_000,
      presenceGraceMs: 50,
      webRoot: join(scratch, 'web'),
      benchLog: undefined,
      remote: undefined,
      files: [],
    },
    {
      clipboard,
      interfaces: new StaticInterfaces([lan('en0', '127.0.0.1')]),
      sleepBlocker: {
        start: () => {
          sleep.starts += 1;
        },
        stop: () => {
          sleep.stops += 1;
        },
      },
    },
  );
  const view = await skiff.presentInvite.execute();
  const joined = await fetch(view?.url ?? '', { redirect: 'manual' });
  target = {
    base: `http://127.0.0.1:${String(skiff.port)}`,
    cookie: joined.headers.get('set-cookie')?.split(';')[0] ?? '',
  };
};

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'skiff-upload-'));
  inbox = join(scratch, 'inbox');
  clipboard = new MemoryClipboard('');
  sleep = { starts: 0, stops: 0 };
  await mkdir(join(scratch, 'web'));
  await launch();
});

afterEach(async () => {
  await skiff.close();
  await rm(scratch, { recursive: true, force: true });
});

const begin = async (size: number) =>
  readState(
    await startUpload(target, { name: 'clip.mov', size, lastModified: 42 }),
  );

describe('resumable upload', () => {
  it('picks up where it stopped when the same file starts again', async () => {
    const { id } = await begin(11);
    await sendChunk(target, { id, offset: 0, bytes: bytesOf('hello') });

    const resumed = await begin(11);
    const last = await readChunk(
      await sendChunk(target, { id, offset: 5, bytes: bytesOf(' world') }),
    );

    expect(resumed).toEqual({ id, offset: 5 });
    expect(last).toEqual({
      offset: 11,
      saved: { name: 'clip.mov', size: 11 },
    });
    expect(await readFile(join(inbox, 'clip.mov'), 'utf8')).toBe('hello world');
    expect(await readdir(inbox)).toEqual(['clip.mov']);
  });

  it('takes chunks in any order and answers overlaps with its offset', async () => {
    const { id } = await begin(10);

    const later = await sendChunk(target, {
      id,
      offset: 5,
      bytes: bytesOf('world'),
    });
    const overlap = await sendChunk(target, {
      id,
      offset: 3,
      bytes: bytesOf('lowo'),
    });
    const first = await readChunk(
      await sendChunk(target, { id, offset: 0, bytes: bytesOf('hello') }),
    );

    expect(later.status).toBe(200);
    expect(overlap.status).toBe(409);
    expect(await overlap.json()).toMatchObject({ offset: 0 });
    expect(first.saved).toEqual({ name: 'clip.mov', size: 10 });
    expect(await readFile(join(inbox, 'clip.mov'), 'utf8')).toBe('helloworld');
  });

  it('drops a damaged chunk and accepts it again', async () => {
    const { id } = await begin(5);

    const damaged = await sendChunk(target, {
      id,
      offset: 0,
      bytes: bytesOf('hello'),
      checksum: '00000000',
    });
    const retried = await sendChunk(target, {
      id,
      offset: 0,
      bytes: bytesOf('hello'),
    });

    expect(damaged.status).toBe(422);
    expect(await damaged.json()).toMatchObject({ offset: 0 });
    expect((await readChunk(retried)).saved).toEqual({
      name: 'clip.mov',
      size: 5,
    });
  });

  it('refuses more bytes than the file holds', async () => {
    const { id } = await begin(3);

    const response = await sendChunk(target, {
      id,
      offset: 0,
      bytes: bytesOf('too long'),
    });

    expect(response.status).toBe(413);
    expect((await begin(3)).offset).toBe(0);
  });

  it('forgets a cancelled upload and its partial file', async () => {
    const { id } = await begin(10);
    await sendChunk(target, { id, offset: 0, bytes: bytesOf('part') });

    const cancelled = await fetch(`${target.base}${uploadPath(id)}`, {
      method: 'DELETE',
      headers: { cookie: target.cookie },
    });
    const after = await sendChunk(target, {
      id,
      offset: 4,
      bytes: bytesOf('rest!!'),
    });

    expect(cancelled.status).toBe(204);
    expect(after.status).toBe(404);
    expect(await readdir(inbox)).toEqual([]);
  });

  it('saves an empty file with a single empty chunk', async () => {
    const { id } = await begin(0);

    const result = await readChunk(
      await sendChunk(target, { id, offset: 0, bytes: new Uint8Array() }),
    );

    expect(result.saved).toEqual({ name: 'clip.mov', size: 0 });
  });

  it('puts a pasted image on the Mac clipboard', async () => {
    const { id } = await readState(
      await startUpload(target, {
        name: 'Pasted image.png',
        size: 3,
        purpose: 'clipboard',
      }),
    );

    await sendChunk(target, { id, offset: 0, bytes: bytesOf('png') });

    expect(clipboard.image).toBe(join(inbox, 'Pasted image.png'));
  });

  it('refuses a file larger than the free space before writing anything', async () => {
    const response = await startUpload(target, {
      name: 'huge.bin',
      size: 10 ** 13,
    });

    expect(response.status).toBe(507);
    const body = (await response.json()) as { message: string };
    expect(body.message).toMatch(
      /^The Mac has .+ free and this file needs 10.0 TB\.$/,
    );
    expect(await readdir(inbox)).toEqual([]);
  });

  it('keeps the Mac awake while chunks arrive and lets it go on close', async () => {
    const { id } = await begin(11);
    expect(sleep.starts).toBe(0);

    await sendChunk(target, { id, offset: 0, bytes: bytesOf('hello') });
    await sendChunk(target, { id, offset: 5, bytes: bytesOf(' world') });
    expect(sleep).toEqual({ starts: 1, stops: 0 });

    await skiff.close();
    expect(sleep).toEqual({ starts: 1, stops: 1 });
  });

  it('resumes after the Mac restarts skiff', async () => {
    const { id } = await begin(11);
    await sendChunk(target, { id, offset: 0, bytes: bytesOf('hello') });

    await skiff.close();
    await launch();
    const resumed = await begin(11);
    const rest = await readChunk(
      await sendChunk(target, {
        id: resumed.id,
        offset: resumed.offset,
        bytes: bytesOf(' world'),
      }),
    );

    expect(resumed).toEqual({ id, offset: 5 });
    expect(rest.saved).toMatchObject({ name: 'clip.mov', size: 11 });
    expect(await readFile(join(inbox, 'clip.mov'), 'utf8')).toBe('hello world');
    expect(await readdir(inbox)).toEqual(['clip.mov']);
  });

  it('lists unfinished files so the phone can offer to continue them', async () => {
    const { id } = await begin(11);
    await sendChunk(target, { id, offset: 0, bytes: bytesOf('hello') });
    await readState(
      await startUpload(target, { name: 'empty-yet.mov', size: 3 }),
    );
    await readState(
      await startUpload(target, {
        name: 'Pasted image.png',
        size: 3,
        purpose: 'clipboard',
      }),
    );

    const response = await fetch(`${target.base}/api/uploads`, {
      headers: { cookie: target.cookie },
    });

    expect(await response.json()).toEqual({
      items: [{ name: 'clip.mov', size: 11, receivedBytes: 5 }],
    });
  });
});
