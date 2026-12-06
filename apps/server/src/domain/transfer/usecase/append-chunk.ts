import type { CopyImage } from '../../clipboard/usecase/copy-image.js';
import {
  addRange,
  coversRange,
  overlapsRange,
  removeRange,
  type ByteRange,
} from '../model/byte-ranges.js';
import { MAX_NAME_ATTEMPTS, numberedName } from '../model/file-name-policy.js';
import {
  NoAvailableNameError,
  UploadBusyError,
  UploadChecksumError,
  UploadIncompleteError,
  UploadNotFoundError,
  UploadOffsetError,
  UploadOverflowError,
} from '../model/transfer-errors.js';
import type { ReceivedFile } from '../model/transfer-file.js';
import {
  isComplete,
  resumeOffset,
  type ChunkRequest,
  type UploadSession,
} from '../model/upload-session.js';
import type { Clock } from '../port/clock.js';
import type { PartStorage } from '../port/part-storage.js';
import type { TransferEvents } from '../port/transfer-events.js';
import type { UploadStore } from '../port/upload-store.js';

export interface AppendChunkDeps {
  readonly store: UploadStore;
  readonly parts: PartStorage;
  readonly events: TransferEvents;
  readonly copyImage: CopyImage;
  readonly clock: Clock;
}

interface PublishedFile {
  readonly name: string;
  readonly path: string;
}

export interface ChunkOutcome {
  readonly offset: number;
  readonly saved: ReceivedFile | undefined;
}

const rangeOf = (chunk: ChunkRequest): ByteRange => ({
  start: chunk.offset,
  end: chunk.offset + chunk.length,
});

const discard = async (content: AsyncIterable<Uint8Array>): Promise<number> => {
  let bytes = 0;
  for await (const part of content) {
    bytes += part.byteLength;
  }
  return bytes;
};

export class AppendChunk {
  private readonly inFlight = new Map<string, readonly ByteRange[]>();

  constructor(private readonly deps: AppendChunkDeps) {}

  async execute(chunk: ChunkRequest): Promise<ChunkOutcome> {
    const session = this.find(chunk.id);
    const range = rangeOf(chunk);
    if (range.end > range.start && coversRange(session.received, range)) {
      await discard(chunk.content);
      return { offset: resumeOffset(session), saved: undefined };
    }
    this.claim(session, range);
    try {
      await this.write(session, chunk, range);
    } finally {
      this.release(session.id, range);
    }
    return this.record(session.id, range);
  }

  private find(id: string): UploadSession {
    const session = this.deps.store.find(id);
    if (!session) {
      throw new UploadNotFoundError(id);
    }
    return session;
  }

  private claim(session: UploadSession, range: ByteRange): void {
    const offset = resumeOffset(session);
    if (range.end > session.size) {
      throw new UploadOverflowError(offset);
    }
    if (overlapsRange(session.received, range)) {
      throw new UploadOffsetError(offset);
    }
    const writing = this.inFlight.get(session.id) ?? [];
    if (overlapsRange(writing, range)) {
      throw new UploadBusyError(offset);
    }
    this.inFlight.set(session.id, [...writing, range]);
  }

  private release(id: string, range: ByteRange): void {
    const remaining = removeRange(this.inFlight.get(id) ?? [], range);
    if (remaining.length === 0) {
      this.inFlight.delete(id);
    } else {
      this.inFlight.set(id, remaining);
    }
  }

  private async write(
    session: UploadSession,
    chunk: ChunkRequest,
    range: ByteRange,
  ): Promise<void> {
    const written = await this.deps.parts.write({
      id: session.id,
      offset: range.start,
      limit: chunk.length,
      content: chunk.content,
    });
    if (written.bytes !== chunk.length) {
      throw new UploadIncompleteError(resumeOffset(session));
    }
    if (chunk.checksum !== undefined && chunk.checksum !== written.checksum) {
      throw new UploadChecksumError(resumeOffset(session));
    }
  }

  private async record(id: string, range: ByteRange): Promise<ChunkOutcome> {
    const latest = this.find(id);
    const updated: UploadSession = {
      ...latest,
      received: addRange(latest.received, range),
      touchedAt: this.deps.clock.now(),
    };
    this.deps.store.save(updated);
    this.deps.events.uploadProgressed(updated);
    const done = isComplete(updated) && !this.inFlight.has(id);
    const saved = done ? await this.finish(updated) : undefined;
    return { offset: resumeOffset(updated), saved };
  }

  private async finish(session: UploadSession): Promise<ReceivedFile> {
    const published = await this.publish(session);
    this.deps.store.remove(session.id);
    this.deps.events.uploadEnded(session);
    const elapsedMs =
      this.deps.clock.now().getTime() - session.startedAt.getTime();
    const received = { name: published.name, size: session.size, elapsedMs };
    if (session.purpose === 'clipboard') {
      await this.deps.copyImage.execute({
        ...published,
        deviceId: session.deviceId,
      });
    } else {
      this.deps.events.filesReceived([received], session.deviceId);
    }
    return received;
  }

  private async publish(session: UploadSession): Promise<PublishedFile> {
    for (let attempt = 0; attempt < MAX_NAME_ATTEMPTS; attempt++) {
      const name = numberedName(session.name, attempt);
      const result = await this.deps.parts.publish(session.id, name);
      if (result.status === 'published') {
        return { name, path: result.path };
      }
    }
    throw new NoAvailableNameError(session.name);
  }
}
