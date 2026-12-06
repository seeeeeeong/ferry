import { describe, expect, it } from 'vitest';

import { CopyImage } from '../../../../../src/domain/clipboard/usecase/copy-image.js';
import { MemoryUploadStore } from '../../../../../src/domain/transfer/adapter/memory-upload-store.js';
import { totalBytes } from '../../../../../src/domain/transfer/model/byte-ranges.js';
import {
  NotEnoughSpaceError,
  UploadBusyError,
  UploadNotFoundError,
  UploadOffsetError,
} from '../../../../../src/domain/transfer/model/transfer-errors.js';
import type { ReceivedFile } from '../../../../../src/domain/transfer/model/transfer-file.js';
import type {
  ChunkWrite,
  PartStorage,
  PublishResult,
  WrittenChunk,
} from '../../../../../src/domain/transfer/port/part-storage.js';
import type { TransferEvents } from '../../../../../src/domain/transfer/port/transfer-events.js';
import { AppendChunk } from '../../../../../src/domain/transfer/usecase/append-chunk.js';
import { CancelUpload } from '../../../../../src/domain/transfer/usecase/cancel-upload.js';
import { StartUpload } from '../../../../../src/domain/transfer/usecase/start-upload.js';
import {
  chunks,
  ManualClock,
  MemoryClipboard,
} from '../../../../support/fakes.js';

class MemoryParts implements PartStorage {
  readonly parts = new Map<string, number>();
  readonly published = new Map<string, string>();
  hold: Promise<void> = Promise.resolve();
  free = Number.POSITIVE_INFINITY;

  constructor(private readonly taken = new Set<string>()) {}

  async create(id: string): Promise<void> {
    this.parts.set(id, 0);
  }

  async write(chunk: ChunkWrite): Promise<WrittenChunk> {
    let bytes = 0;
    for await (const part of chunk.content) {
      bytes += part.byteLength;
    }
    await this.hold;
    this.parts.set(chunk.id, chunk.offset + bytes);
    return { bytes, checksum: 0 };
  }

  async publish(id: string, name: string): Promise<PublishResult> {
    if (this.taken.has(name)) {
      return { status: 'name-taken' };
    }
    this.parts.delete(id);
    this.published.set(name, id);
    return { status: 'published', path: `/inbox/${name}` };
  }

  async remove(id: string): Promise<void> {
    this.parts.delete(id);
  }

  async availableBytes(): Promise<number> {
    return this.free;
  }
}

const setup = (taken?: Set<string>) => {
  const store = new MemoryUploadStore();
  const parts = new MemoryParts(taken);
  const clock = new ManualClock();
  const received: ReceivedFile[] = [];
  const clipboard = new MemoryClipboard();
  const progress: string[] = [];
  const events: TransferEvents = {
    uploadProgressed: (session) => {
      progress.push(`${session.id}@${String(totalBytes(session.received))}`);
    },
    uploadEnded: (session) => {
      progress.push(`${session.id} ended`);
    },
    filesReceived: (files) => {
      received.push(...files);
    },
    outboxChanged: () => undefined,
    downloadFinished: () => undefined,
  };
  let count = 0;
  const ids = { next: () => `upload-${String(++count)}` };
  return {
    parts,
    clock,
    received,
    progress,
    clipboard,
    start: new StartUpload({ store, parts, ids, events, clock }),
    append: new AppendChunk({
      store,
      parts,
      events,
      copyImage: new CopyImage({
        clipboard,
        events: { textReceived: () => undefined, imageCopied: () => undefined },
      }),
      clock,
    }),
    cancel: new CancelUpload({ store, parts, events }),
  };
};

const piece = (id: string, offset: number, text: string) => ({
  id,
  offset,
  length: text.length,
  checksum: undefined,
  content: chunks(text),
});

describe('StartUpload', () => {
  it('cleans the name and reuses the session for the same file', async () => {
    const { start } = setup();

    const first = await start.execute({
      name: '../a.mov',
      size: 3,
      lastModified: 1,
    });
    const again = await start.execute({
      name: '../a.mov',
      size: 3,
      lastModified: 1,
    });
    const other = await start.execute({
      name: '../a.mov',
      size: 3,
      lastModified: 2,
    });

    expect(first.name).toBe('a.mov');
    expect(again.id).toBe(first.id);
    expect(other.id).not.toBe(first.id);
  });

  it('drops uploads idle for an hour before starting another', async () => {
    const { start, parts, clock } = setup();
    const stale = await start.execute({ name: 'a', size: 3, lastModified: 1 });

    clock.advance(60 * 60 * 1000);
    await start.execute({ name: 'b', size: 3, lastModified: 1 });

    expect(parts.parts.has(stale.id)).toBe(false);
  });
});

describe('StartUpload free space', () => {
  it('refuses a file larger than the free space and creates no part', async () => {
    const { start, parts } = setup();
    parts.free = 4;

    await expect(
      start.execute({ name: 'a', size: 5, lastModified: 1 }),
    ).rejects.toMatchObject(
      Object.assign(new NotEnoughSpaceError(5, 4), { needed: 5, available: 4 }),
    );
    expect(parts.parts.size).toBe(0);
  });

  it('asks only for the bytes still missing when resuming', async () => {
    const { start, append, parts } = setup();
    const session = await start.execute({
      name: 'a',
      size: 6,
      lastModified: 1,
    });
    await append.execute(piece(session.id, 0, 'abc'));
    parts.free = 3;

    const resumed = await start.execute({
      name: 'a',
      size: 6,
      lastModified: 1,
    });

    expect(resumed.id).toBe(session.id);
  });
});

describe('AppendChunk', () => {
  it('publishes under a free name and reports how long it took', async () => {
    const { start, append, clock, received, parts, progress } = setup(
      new Set(['a.mov']),
    );
    const session = await start.execute({
      name: 'a.mov',
      size: 5,
      lastModified: 1,
    });

    clock.advance(2000);
    const outcome = await append.execute(piece(session.id, 0, 'hello'));

    expect(outcome.saved).toEqual({
      name: 'a (1).mov',
      size: 5,
      elapsedMs: 2000,
    });
    expect(received).toEqual([outcome.saved]);
    expect(parts.published.get('a (1).mov')).toBe(session.id);
    expect(progress).toEqual(['upload-1@0', 'upload-1@5', 'upload-1 ended']);
  });

  it('assembles chunks that arrive out of order and finishes once', async () => {
    const { start, append, received } = setup();
    const session = await start.execute({
      name: 'a',
      size: 6,
      lastModified: 1,
    });

    const second = await append.execute(piece(session.id, 3, 'def'));
    const first = await append.execute(piece(session.id, 0, 'abc'));

    expect(second).toEqual({ offset: 0, saved: undefined });
    expect(first.saved).toMatchObject({ name: 'a', size: 6 });
    expect(received).toHaveLength(1);
  });

  it('accepts a chunk it already has without writing it again', async () => {
    const { start, append } = setup();
    const session = await start.execute({
      name: 'a',
      size: 6,
      lastModified: 1,
    });
    await append.execute(piece(session.id, 0, 'abc'));

    const repeated = await append.execute(piece(session.id, 0, 'abc'));

    expect(repeated).toEqual({ offset: 3, saved: undefined });
  });

  it('refuses a chunk that half overlaps what it has', async () => {
    const { start, append } = setup();
    const session = await start.execute({
      name: 'a',
      size: 6,
      lastModified: 1,
    });
    await append.execute(piece(session.id, 0, 'abc'));

    await expect(
      append.execute(piece(session.id, 2, 'cd')),
    ).rejects.toBeInstanceOf(UploadOffsetError);
  });

  it('copies a pasted image instead of announcing a received file', async () => {
    const { start, append, received, clipboard } = setup();
    const session = await start.execute({
      name: 'Pasted image.png',
      size: 3,
      lastModified: 1,
      purpose: 'clipboard',
    });

    await append.execute(piece(session.id, 0, 'png'));

    expect(clipboard.image).toBe('/inbox/Pasted image.png');
    expect(received).toEqual([]);
  });

  it('refuses the same range while it is still being written', async () => {
    const { start, append, parts } = setup();
    const session = await start.execute({
      name: 'a',
      size: 10,
      lastModified: 1,
    });
    let release = (): void => undefined;
    parts.hold = new Promise((resolve) => {
      release = resolve;
    });

    const first = append.execute(piece(session.id, 0, '12345'));
    const second = append.execute(piece(session.id, 0, '12345'));
    const other = append.execute(piece(session.id, 5, '67890'));

    await expect(second).rejects.toBeInstanceOf(UploadBusyError);
    release();
    await first;
    expect((await other).saved).toMatchObject({ size: 10 });
  });

  it('does not know a cancelled upload', async () => {
    const { start, append, cancel } = setup();
    const session = await start.execute({
      name: 'a',
      size: 10,
      lastModified: 1,
    });

    await cancel.execute(session.id);

    await expect(
      append.execute(piece(session.id, 0, 'x')),
    ).rejects.toBeInstanceOf(UploadNotFoundError);
  });
});
