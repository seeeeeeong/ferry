import {
  CHUNK_CONTENT_TYPE,
  chunkResultSchema,
  crc32,
  formatChecksum,
  ROUTES,
  UPLOAD_CHECKSUM_HEADER,
  UPLOAD_OFFSET_HEADER,
  uploadPath,
  uploadRejectionSchema,
  uploadStateSchema,
  type ReceivedFileDto,
  type UploadResultDto,
  type UploadPurpose,
  type UploadStateDto,
} from '@ferry/contract';

import { HttpError, readJson } from './http-client';

export interface UploadProgress {
  readonly loaded: number;
  readonly total: number;
}

interface Chunk {
  readonly offset: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly checksum: string;
}

interface ChunkResponse {
  readonly status: number;
  readonly body: unknown;
}

export class UploadCancelledError extends Error {
  constructor() {
    super('Cancelled.');
    this.name = 'UploadCancelledError';
  }
}

export class ConnectionLostError extends Error {
  constructor() {
    super('Lost the connection. Pick the same file again to continue.');
    this.name = 'ConnectionLostError';
  }
}

const CHUNK_BYTES = 8 * 1024 * 1024;
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000];
const RETRYABLE = new Set([409, 422]);
const PARALLEL_CHUNKS = 2;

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

const readChunk = async (file: File, offset: number): Promise<Chunk> => {
  const end = Math.min(file.size, offset + CHUNK_BYTES);
  const bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
  return { offset, bytes, checksum: formatChecksum(crc32(bytes)) };
};

const wait = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new UploadCancelledError());
      },
      { once: true },
    );
  });

const startSession = async (
  file: File,
  purpose: UploadPurpose,
): Promise<UploadStateDto> => {
  const response = await fetch(ROUTES.uploads, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: file.name,
      size: file.size,
      lastModified: Math.max(0, Math.trunc(file.lastModified)),
      purpose,
    }),
  }).catch(() => {
    throw new ConnectionLostError();
  });
  return uploadStateSchema.parse(await readJson(response));
};

interface ChunkSend {
  readonly id: string;
  readonly chunk: Chunk;
  readonly signal: AbortSignal;
  readonly onSent: (bytes: number) => void;
}

const putChunk = ({
  id,
  chunk,
  signal,
  onSent,
}: ChunkSend): Promise<ChunkResponse> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new UploadCancelledError());
      return;
    }
    const request = new XMLHttpRequest();
    request.open('PATCH', uploadPath(id));
    request.responseType = 'json';
    request.setRequestHeader('content-type', CHUNK_CONTENT_TYPE);
    request.setRequestHeader(UPLOAD_OFFSET_HEADER, String(chunk.offset));
    request.setRequestHeader(UPLOAD_CHECKSUM_HEADER, chunk.checksum);
    request.upload.addEventListener('progress', (event) => {
      onSent(event.loaded);
    });
    request.addEventListener('load', () => {
      resolve({ status: request.status, body: request.response });
    });
    request.addEventListener('error', () => {
      reject(new ConnectionLostError());
    });
    request.addEventListener('abort', () => {
      reject(new UploadCancelledError());
    });
    signal.addEventListener(
      'abort',
      () => {
        request.abort();
      },
      { once: true },
    );
    request.send(chunk.bytes);
  });

export interface FileUpload {
  readonly file: File;
  readonly signal: AbortSignal;
  readonly onSent: (bytes: number) => void;
  readonly purpose?: UploadPurpose;
}

class ResumableUpload {
  private id = '';
  private queue: number[] = [];
  private confirmed = 0;
  private failures = 0;
  private saved: ReceivedFileDto | undefined;
  private readonly sending = new Map<number, number>();
  private readonly halt = new AbortController();

  constructor(private readonly job: FileUpload) {
    if (job.signal.aborted) {
      this.halt.abort();
    }
    job.signal.addEventListener(
      'abort',
      () => {
        this.halt.abort();
      },
      { once: true },
    );
  }

  async run(): Promise<ReceivedFileDto> {
    const state = await startSession(this.job.file, this.job.purpose ?? 'file');
    this.id = state.id;
    this.confirmed = state.offset;
    this.queue = chunkOffsets(state.offset, this.job.file.size);
    this.report();
    await Promise.all(
      Array.from({ length: PARALLEL_CHUNKS }, () =>
        this.work().catch((error: unknown) => {
          this.halt.abort();
          throw error;
        }),
      ),
    );
    if (!this.saved) {
      throw new ConnectionLostError();
    }
    return this.saved;
  }

  cancel(): void {
    if (this.id !== '') {
      void fetch(uploadPath(this.id), { method: 'DELETE' }).catch(
        () => undefined,
      );
    }
  }

  private async work(): Promise<void> {
    for (let offset = this.queue.shift(); offset !== undefined;) {
      await this.deliver(await readChunk(this.job.file, offset));
      offset = this.queue.shift();
    }
  }

  private async deliver(chunk: Chunk): Promise<void> {
    while (!(await this.attempt(chunk))) {
      const delay = RETRY_DELAYS_MS[this.failures];
      if (delay === undefined) {
        throw new ConnectionLostError();
      }
      this.failures += 1;
      await wait(delay, this.halt.signal);
    }
  }

  private async attempt(chunk: Chunk): Promise<boolean> {
    try {
      const response = await putChunk({
        id: this.id,
        chunk,
        signal: this.halt.signal,
        onSent: (sent) => {
          this.sending.set(chunk.offset, sent);
          this.report();
        },
      });
      return this.accept(chunk, response);
    } catch (error) {
      if (error instanceof ConnectionLostError) {
        return false;
      }
      throw error;
    } finally {
      this.sending.delete(chunk.offset);
    }
  }

  private accept(chunk: Chunk, response: ChunkResponse): boolean {
    this.sending.delete(chunk.offset);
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
    this.report();
    return true;
  }

  private report(): void {
    const sending = [...this.sending.values()].reduce((a, b) => a + b, 0);
    this.job.onSent(Math.min(this.job.file.size, this.confirmed + sending));
  }
}

export const uploadFile = async (job: FileUpload): Promise<ReceivedFileDto> => {
  const upload = new ResumableUpload(job);
  try {
    return await upload.run();
  } catch (error) {
    if (error instanceof UploadCancelledError) {
      upload.cancel();
    }
    throw error;
  }
};

export const uploadFiles = async (
  files: readonly File[],
  onProgress: (progress: UploadProgress) => void,
  signal: AbortSignal,
): Promise<UploadResultDto> => {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const saved: ReceivedFileDto[] = [];
  let done = 0;
  for (const file of files) {
    saved.push(
      await uploadFile({
        file,
        signal,
        onSent: (bytes) => {
          onProgress({ loaded: done + bytes, total });
        },
      }),
    );
    done += file.size;
  }
  return { saved };
};
