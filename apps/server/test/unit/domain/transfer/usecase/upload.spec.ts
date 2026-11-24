import { describe, expect, it } from 'vitest';

import { CopyImage } from '../../../../../src/domain/clipboard/usecase/copy-image.js';
import { MemoryUploadStore } from '../../../../../src/domain/transfer/adapter/memory-upload-store.js';
import {
  UploadBusyError,
  UploadNotFoundError,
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

  async truncate(id: string, length: number): Promise<void> {
    this.parts.set(id, length);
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
      progress.push(`${session.id}@${String(session.offset)}`);
    },
    uploadEnded: (id) => {
      progress.push(`${id} ended`);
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
    const outcome = await append.execute({
      id: session.id,
      offset: 0,
      checksum: undefined,
      content: chunks('hello'),
    });

    expect(outcome.saved).toEqual({
      name: 'a (1).mov',
      size: 5,
      elapsedMs: 2000,
    });
    expect(received).toEqual([outcome.saved]);
    expect(progress).toEqual(['upload-1@0', 'upload-1@5', 'upload-1 ended']);
    expect(parts.published.get('a (1).mov')).toBe(session.id);
  });

  it('copies a pasted image instead of announcing a received file', async () => {
    const { start, append, received, clipboard } = setup();
    const session = await start.execute({
      name: 'Pasted image.png',
      size: 3,
      lastModified: 1,
      purpose: 'clipboard',
    });

    await append.execute({
      id: session.id,
      offset: 0,
      checksum: undefined,
      content: chunks('png'),
    });

    expect(clipboard.image).toBe('/inbox/Pasted image.png');
    expect(received).toEqual([]);
  });

  it('refuses a second chunk while the first is still being written', async () => {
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

    const first = append.execute({
      id: session.id,
      offset: 0,
      checksum: undefined,
      content: chunks('12345'),
    });
    const second = append.execute({
      id: session.id,
      offset: 0,
      checksum: undefined,
      content: chunks('12345'),
    });

    await expect(second).rejects.toBeInstanceOf(UploadBusyError);
    release();
    expect((await first).offset).toBe(5);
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
      append.execute({
        id: session.id,
        offset: 0,
        checksum: undefined,
        content: chunks('x'),
      }),
    ).rejects.toBeInstanceOf(UploadNotFoundError);
  });
});
