import { afterEach, describe, expect, it, vi } from 'vitest';

import { HttpError } from '../../src/api/http-client';
import {
  ConnectionLostError,
  UploadCancelledError,
  uploadFile,
  uploadFiles,
} from '../../src/api/upload-client';
import {
  FakeUploadServer,
  type FakeServerOptions,
} from '../support/fake-upload-server';

const MIB = 1024 * 1024;
const CHUNK = 8 * MIB;

const patterned = (size: number): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(size);
  for (let index = 0; index < size; index += 1) {
    bytes[index] = (index * 31 + (index >> 13)) & 0xff;
  }
  return bytes;
};

const makeFile = (
  size: number,
  name = 'clip.mov',
): { file: File; bytes: Uint8Array } => {
  const bytes = patterned(size);
  return {
    file: new File([bytes], name, { lastModified: 1_700_000_000_000 }),
    bytes,
  };
};

const firstDifference = (actual: Uint8Array, expected: Uint8Array): number => {
  if (actual.length !== expected.length) {
    return Math.min(actual.length, expected.length);
  }
  return Buffer.compare(actual, expected) === 0
    ? -1
    : actual.findIndex((byte, index) => byte !== expected[index]);
};

const serve = (options?: FakeServerOptions): FakeUploadServer => {
  const server = new FakeUploadServer(options);
  vi.stubGlobal('fetch', server.fetch);
  vi.stubGlobal('XMLHttpRequest', server.xhrClass());
  return server;
};

const until = async (condition: () => boolean): Promise<void> => {
  while (!condition()) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

const start = (
  file: File,
  sent: number[] = [],
  signal = new AbortController().signal,
) =>
  uploadFile({
    file,
    signal,
    onSent: (bytes) => {
      sent.push(bytes);
    },
  });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('uploadFile', () => {
  it('sends every chunk with its checksum and the server reassembles the file', async () => {
    const { file, bytes } = makeFile(2 * CHUNK + MIB);
    const server = serve();
    const sent: number[] = [];

    const saved = await start(file, sent);

    expect(saved).toEqual({ name: 'clip.mov', size: file.size });
    expect(
      server.attempts.map((a) => a.offset).toSorted((a, b) => a - b),
    ).toEqual([0, CHUNK, 2 * CHUNK]);
    expect(firstDifference(server.bytesFrom(0), bytes)).toBe(-1);
    expect(sent.at(-1)).toBe(file.size);
    expect(server.starts).toEqual([
      {
        name: 'clip.mov',
        size: file.size,
        lastModified: 1_700_000_000_000,
        purpose: 'file',
      },
    ]);
  });

  it('keeps two chunks in flight at once', async () => {
    const { file } = makeFile(3 * CHUNK);
    const server = serve({ hold: true });
    const upload = start(file);

    const first = await server.nextHeld();
    const second = await server.nextHeld();
    expect([first.request.offset, second.request.offset]).toEqual([0, CHUNK]);
    expect(server.maxInFlight).toBe(2);

    first.reply();
    const third = await server.nextHeld();
    second.reply();
    third.reply();

    await expect(upload).resolves.toEqual({
      name: 'clip.mov',
      size: file.size,
    });
    expect(server.maxInFlight).toBe(2);
  });

  it('never moves the progress backwards while chunks finish', async () => {
    const { file } = makeFile(2 * CHUNK + MIB);
    const server = serve({ hold: true });
    const sent: number[] = [];
    const upload = start(file, sent);

    const first = await server.nextHeld();
    const second = await server.nextHeld();
    first.progress(CHUNK);
    second.progress(CHUNK / 2);
    first.reply();
    const third = await server.nextHeld();
    third.progress(MIB);
    second.progress(CHUNK);
    second.reply();
    third.reply();
    await upload;

    const backwards = sent.filter(
      (value, index) => index > 0 && value < (sent[index - 1] ?? 0),
    );
    expect(backwards).toEqual([]);
    expect(sent.at(-1)).toBe(file.size);
  });

  it('resumes from the offset the server already has', async () => {
    const { file, bytes } = makeFile(2 * CHUNK + MIB);
    const server = serve({ startOffset: CHUNK });
    const sent: number[] = [];

    await start(file, sent);

    expect(
      server.attempts.map((a) => a.offset).toSorted((a, b) => a - b),
    ).toEqual([CHUNK, 2 * CHUNK]);
    expect(sent[0]).toBe(CHUNK);
    expect(firstDifference(server.bytesFrom(CHUNK), bytes.slice(CHUNK))).toBe(
      -1,
    );
  });

  it('resends a rejected chunk after a one second wait', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { file } = makeFile(MIB);
    const server = serve({
      decide: (_request, attempt) =>
        attempt === 0
          ? { status: 422, body: { message: 'Checksum mismatch.', offset: 0 } }
          : undefined,
    });
    const upload = start(file);

    await until(() => vi.getTimerCount() === 1);
    await vi.advanceTimersByTimeAsync(999);
    expect(server.attempts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(upload).resolves.toEqual({ name: 'clip.mov', size: MIB });
    expect(server.attempts).toHaveLength(2);
  });

  it('gives up after six failures in a row with backoff of 1, 2, 4, 8, 8 and 8 seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { file } = makeFile(MIB);
    const server = serve({ decide: () => 'drop' });
    const outcome = start(file).catch((error: unknown) => error);

    for (const delay of [1000, 2000, 4000, 8000, 8000, 8000]) {
      await until(() => vi.getTimerCount() === 1);
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(vi.getTimerCount()).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
    }

    await expect(outcome).resolves.toBeInstanceOf(ConnectionLostError);
    expect(server.attempts).toHaveLength(7);
  });

  it('fails at once on a status that retrying cannot fix', async () => {
    const { file } = makeFile(MIB);
    const server = serve({
      decide: () => ({
        status: 413,
        body: { message: 'Bytes past the end.', offset: 0 },
      }),
    });

    const error = await start(file).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 413,
      message: 'Bytes past the end.',
    });
    expect(server.attempts).toHaveLength(1);
  });

  it('aborts the chunks in flight and deletes the session when cancelled', async () => {
    const { file } = makeFile(2 * CHUNK);
    const server = serve({ hold: true });
    const controller = new AbortController();
    const upload = start(file, [], controller.signal);

    await server.nextHeld();
    controller.abort();

    await expect(upload).rejects.toBeInstanceOf(UploadCancelledError);
    expect(server.deletes).toEqual(['/api/uploads/upload-1']);
  });

  it('sends nothing once the upload is cancelled', async () => {
    const { file } = makeFile(MIB);
    const server = serve();
    const controller = new AbortController();
    controller.abort();

    await expect(start(file, [], controller.signal)).rejects.toBeInstanceOf(
      UploadCancelledError,
    );
    expect(server.attempts).toHaveLength(0);
    expect(server.deletes).toEqual(['/api/uploads/upload-1']);
  });

  it('stops the other chunks when one fails for good', async () => {
    const { file } = makeFile(3 * CHUNK);
    const server = serve({
      hold: true,
      decide: (request) =>
        request.offset === 0
          ? { status: 413, body: { message: 'Bytes past the end.', offset: 0 } }
          : undefined,
    });
    const upload = start(file);

    const first = await server.nextHeld();
    const second = await server.nextHeld();
    first.reply();
    await expect(upload).rejects.toBeInstanceOf(HttpError);
    second.reply();
    await new Promise((resolve) => setImmediate(resolve));

    expect(server.attempts.map((a) => a.offset)).toEqual([0, CHUNK]);
    expect(server.deletes).toEqual([]);
  });

  it('sends an empty file as one empty chunk', async () => {
    const { file } = makeFile(0, 'empty.txt');
    const server = serve();

    await expect(start(file)).resolves.toEqual({ name: 'empty.txt', size: 0 });
    expect(server.attempts.map((a) => a.bytes.byteLength)).toEqual([0]);
  });

  it('marks a pasted image as a clipboard upload', async () => {
    const { file } = makeFile(MIB, 'Pasted image.png');
    const server = serve();

    await uploadFile({
      file,
      signal: new AbortController().signal,
      onSent: () => undefined,
      purpose: 'clipboard',
    });

    expect(server.starts).toMatchObject([{ purpose: 'clipboard' }]);
  });
});

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

const replyAll = async (
  server: FakeUploadServer,
  count: number,
): Promise<void> => {
  for (let index = 0; index < count; index += 1) {
    (await server.nextHeld()).reply();
  }
};

const sendAll = (files: File[], signal = new AbortController().signal) =>
  uploadFiles(files, () => undefined, signal);

describe('uploadFiles', () => {
  it('reports progress across all files against the total size', async () => {
    const { file } = makeFile(MIB);
    serve();
    const progress: { loaded: number; total: number }[] = [];

    const result = await uploadFiles(
      [file, file],
      (value) => {
        progress.push(value);
      },
      new AbortController().signal,
    );

    expect(result.saved).toHaveLength(2);
    expect(progress.at(-1)).toEqual({ loaded: 2 * MIB, total: 2 * MIB });
    const backwards = progress.filter(
      (value, index) =>
        index > 0 && value.loaded < (progress[index - 1]?.loaded ?? 0),
    );
    expect(backwards).toEqual([]);
  });

  it('sends four small files at once instead of one after another', async () => {
    const files = Array.from(
      { length: 6 },
      (_, index) => makeFile(MIB, `photo-${String(index)}.jpg`).file,
    );
    const server = serve({ hold: true });
    const upload = sendAll(files);

    const held = [
      await server.nextHeld(),
      await server.nextHeld(),
      await server.nextHeld(),
      await server.nextHeld(),
    ];
    await settle();
    expect(server.attempts).toHaveLength(4);
    expect(new Set(held.map((chunk) => chunk.request.session)).size).toBe(4);

    for (const chunk of held) {
      chunk.reply();
    }
    await replyAll(server, 2);

    await expect(upload).resolves.toMatchObject({
      saved: files.map((file) => ({ name: file.name })),
    });
    expect(server.maxInFlight).toBe(4);
  });

  it('keeps the chunks in flight within 16 MiB across files', async () => {
    const files = Array.from(
      { length: 3 },
      (_, index) => makeFile(6 * MIB, `scan-${String(index)}.pdf`).file,
    );
    const server = serve({ hold: true });
    const upload = sendAll(files);

    const first = await server.nextHeld();
    const second = await server.nextHeld();
    await settle();
    expect(server.attempts).toHaveLength(2);

    first.reply();
    const third = await server.nextHeld();
    second.reply();
    third.reply();

    await expect(upload).resolves.toMatchObject({
      saved: files.map(() => ({})),
    });
    expect(server.maxInFlight).toBe(2);
  });

  it('returns the saved files in the order they were picked', async () => {
    const files = [makeFile(MIB, 'a.txt').file, makeFile(MIB, 'b.txt').file];
    const server = serve({ hold: true });
    const upload = sendAll(files);

    const first = await server.nextHeld();
    const second = await server.nextHeld();
    second.reply();
    await settle();
    first.reply();

    await expect(upload).resolves.toEqual({
      saved: [
        { name: 'a.txt', size: MIB },
        { name: 'b.txt', size: MIB },
      ],
    });
  });

  it('deletes every unfinished session when cancelled', async () => {
    const files = [makeFile(MIB, 'a.txt').file, makeFile(MIB, 'b.txt').file];
    const server = serve({ hold: true });
    const controller = new AbortController();
    const upload = sendAll(files, controller.signal);

    await server.nextHeld();
    await server.nextHeld();
    controller.abort();

    await expect(upload).rejects.toBeInstanceOf(UploadCancelledError);
    expect(server.deletes.toSorted((a, b) => a.localeCompare(b))).toEqual([
      '/api/uploads/upload-1',
      '/api/uploads/upload-2',
    ]);
  });
});
