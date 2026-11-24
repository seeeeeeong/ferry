import type { CopyImage } from '../../clipboard/usecase/copy-image.js';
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
    const published = await this.publish(session);
    this.deps.store.remove(session.id);
    this.deps.events.uploadEnded(session.id);
    const elapsedMs =
      this.deps.clock.now().getTime() - session.startedAt.getTime();
    const received = { name: published.name, size: session.size, elapsedMs };
    if (session.purpose === 'clipboard') {
      await this.deps.copyImage.execute(published);
    } else {
      this.deps.events.filesReceived([received]);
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
