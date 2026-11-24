import { MAX_NAME_ATTEMPTS, numberedName } from '../model/file-name-policy.js';
import {
  NoAvailableNameError,
  UploadBusyError,
  UploadChecksumError,
  UploadNotFoundError,
  UploadOffsetError,
} from '../model/transfer-errors.js';
import type { ReceivedFile } from '../model/transfer-file.js';
import {
  isComplete,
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
  readonly clock: Clock;
}

export interface ChunkOutcome {
  readonly offset: number;
  readonly saved: ReceivedFile | undefined;
}

export class AppendChunk {
  private readonly writing = new Set<string>();

  constructor(private readonly deps: AppendChunkDeps) {}

  async execute(chunk: ChunkRequest): Promise<ChunkOutcome> {
    const session = this.claim(chunk);
    try {
      const advanced = await this.write(session, chunk);
      this.deps.store.save(advanced);
      this.deps.events.uploadProgressed(advanced);
      const saved = isComplete(advanced)
        ? await this.finish(advanced)
        : undefined;
      return { offset: advanced.offset, saved };
    } finally {
      this.writing.delete(session.id);
    }
  }

  private claim(chunk: ChunkRequest): UploadSession {
    const session = this.deps.store.find(chunk.id);
    if (!session) {
      throw new UploadNotFoundError(chunk.id);
    }
    if (this.writing.has(session.id)) {
      throw new UploadBusyError(session.offset);
    }
    if (chunk.offset !== session.offset) {
      throw new UploadOffsetError(session.offset);
    }
    this.writing.add(session.id);
    return session;
  }

  private async write(
    session: UploadSession,
    chunk: ChunkRequest,
  ): Promise<UploadSession> {
    try {
      const written = await this.deps.parts.write({
        id: session.id,
        offset: session.offset,
        limit: session.size - session.offset,
        content: chunk.content,
      });
      if (chunk.checksum !== undefined && chunk.checksum !== written.checksum) {
        throw new UploadChecksumError(session.offset);
      }
      const touchedAt = this.deps.clock.now();
      return { ...session, offset: session.offset + written.bytes, touchedAt };
    } catch (error) {
      await this.deps.parts.truncate(session.id, session.offset);
      throw error;
    }
  }

  private async finish(session: UploadSession): Promise<ReceivedFile> {
    for (let attempt = 0; attempt < MAX_NAME_ATTEMPTS; attempt++) {
      const name = numberedName(session.name, attempt);
      if ((await this.deps.parts.publish(session.id, name)) === 'published') {
        this.deps.store.remove(session.id);
        this.deps.events.uploadEnded(session.id);
        const elapsedMs =
          this.deps.clock.now().getTime() - session.startedAt.getTime();
        const received = { name, size: session.size, elapsedMs };
        this.deps.events.filesReceived([received]);
        return received;
      }
    }
    throw new NoAvailableNameError(session.name);
  }
}
