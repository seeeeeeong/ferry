import {
  chunkResultSchema,
  crc32,
  formatChecksum,
  uploadRejectionSchema,
  type ReceivedFileDto,
  type UploadPurpose,
} from '@skiff/contract';

import { HttpError } from './http-client';
import {
  ConnectionLostError,
  deleteSession,
  startSession,
  type Chunk,
  type ChunkResponse,
} from './upload-transport';

export interface TransferJob {
  readonly file: File;
  readonly purpose: UploadPurpose;
}

const CHUNK_BYTES = 8 * 1024 * 1024;
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000];
const RETRYABLE = new Set([409, 422]);

const chunkOffsets = (from: number, size: number): number[] => {
  if (size === 0) {
    return [0];
  }
  const offsets: number[] = [];
  for (let offset = from; offset < size; offset += CHUNK_BYTES) {
    offsets.push(offset);
  }
  return offsets;
};

export class FileTransfer {
  private id = '';
  private session: Promise<void> | undefined;
  private offsets: number[] = [];
  private confirmed = 0;
  private failures = 0;
  private saved: ReceivedFileDto | undefined;
  private readonly sending = new Map<number, number>();

  constructor(private readonly job: TransferJob) {}

  get sessionId(): string {
    return this.id;
  }

  async claim(): Promise<number | undefined> {
    this.session ??= this.open();
    await this.session;
    return this.offsets.shift();
  }

  chunkLength(offset: number): number {
    return Math.min(CHUNK_BYTES, this.job.file.size - offset);
  }

  async read(offset: number): Promise<Chunk> {
    const end = offset + this.chunkLength(offset);
    const bytes = new Uint8Array(
      await this.job.file.slice(offset, end).arrayBuffer(),
    );
    return { offset, bytes, checksum: formatChecksum(crc32(bytes)) };
  }

  track(offset: number, sent: number): void {
    this.sending.set(offset, sent);
  }

  untrack(offset: number): void {
    this.sending.delete(offset);
  }

  accept(chunk: Chunk, response: ChunkResponse): boolean {
    this.untrack(chunk.offset);
    if (RETRYABLE.has(response.status)) {
      return false;
    }
    if (response.status !== 200) {
      const message = uploadRejectionSchema.safeParse(response.body).data
        ?.message;
      throw new HttpError(
        response.status,
        message ?? `Upload failed (${String(response.status)})`,
      );
    }
    this.saved ??= chunkResultSchema.parse(response.body).saved;
    this.confirmed += chunk.bytes.byteLength;
    this.failures = 0;
    return true;
  }

  backoff(): number | undefined {
    const delay = RETRY_DELAYS_MS[this.failures];
    if (delay !== undefined) {
      this.failures += 1;
    }
    return delay;
  }

  sent(): number {
    const sending = [...this.sending.values()].reduce((a, b) => a + b, 0);
    return Math.min(this.job.file.size, this.confirmed + sending);
  }

  result(): ReceivedFileDto {
    if (!this.saved) {
      throw new ConnectionLostError();
    }
    return this.saved;
  }

  discard(): void {
    if (this.id !== '' && !this.saved) {
      deleteSession(this.id);
    }
  }

  private async open(): Promise<void> {
    const state = await startSession(this.job.file, this.job.purpose);
    this.id = state.id;
    this.confirmed = state.offset;
    this.offsets = chunkOffsets(state.offset, this.job.file.size);
  }
}
