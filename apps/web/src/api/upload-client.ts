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
  private offset = 0;
  private failures = 0;

  constructor(private readonly job: FileUpload) {}

  async run(): Promise<ReceivedFileDto> {
    await this.resync();
    let next = readChunk(this.job.file, this.offset);
    for (;;) {
      const chunk = await next;
      const after = chunk.offset + chunk.bytes.byteLength;
      next = readChunk(this.job.file, after);
      const saved = await this.send(chunk);
      if (saved) {
        return saved;
      }
      if (this.offset !== after) {
        next = readChunk(this.job.file, this.offset);
      }
    }
  }

  cancel(): void {
    if (this.id !== '') {
      void fetch(uploadPath(this.id), { method: 'DELETE' }).catch(
        () => undefined,
      );
    }
  }

  private async resync(): Promise<void> {
    const state = await startSession(this.job.file, this.job.purpose ?? 'file');
    this.id = state.id;
    this.offset = state.offset;
    this.job.onSent(this.offset);
  }

  private async send(chunk: Chunk): Promise<ReceivedFileDto | undefined> {
    try {
      const response = await putChunk({
        id: this.id,
        chunk,
        signal: this.job.signal,
        onSent: (sent) => {
          this.job.onSent(chunk.offset + sent);
        },
      });
      return this.accept(response);
    } catch (error) {
      if (!(error instanceof ConnectionLostError)) {
        throw error;
      }
      await this.recover(error);
      return undefined;
    }
  }

  private accept(response: ChunkResponse): ReceivedFileDto | undefined {
    if (RETRYABLE.has(response.status)) {
      this.offset = uploadRejectionSchema.parse(response.body).offset;
      return undefined;
    }
    if (response.status !== 200) {
      const message = uploadRejectionSchema.safeParse(response.body).data
        ?.message;
      throw new HttpError(
        response.status,
        message ?? `Upload failed (${String(response.status)})`,
      );
    }
    const result = chunkResultSchema.parse(response.body);
    this.offset = result.offset;
    this.failures = 0;
    this.job.onSent(this.offset);
    return result.saved;
  }

  private async recover(error: ConnectionLostError): Promise<void> {
    const delay = RETRY_DELAYS_MS[this.failures];
    if (delay === undefined) {
      throw error;
    }
    this.failures += 1;
    await wait(delay, this.job.signal);
    await this.resync().catch((resyncError: unknown) => {
      if (!(resyncError instanceof ConnectionLostError)) {
        throw resyncError;
      }
    });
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
