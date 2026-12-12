import {
  CHUNK_CONTENT_TYPE,
  ROUTES,
  UPLOAD_CHECKSUM_HEADER,
  UPLOAD_OFFSET_HEADER,
  uploadPath,
  uploadStateSchema,
  type UploadPurpose,
  type UploadStateDto,
} from '@skiff/contract';

import { readJson } from './http-client';

export interface Chunk {
  readonly offset: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly checksum: string;
}

export interface ChunkResponse {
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

export const startSession = async (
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

export const deleteSession = (id: string): void => {
  void fetch(uploadPath(id), { method: 'DELETE' }).catch(() => undefined);
};

export interface ChunkSend {
  readonly id: string;
  readonly chunk: Chunk;
  readonly signal: AbortSignal;
  readonly onSent: (bytes: number) => void;
}

export const putChunk = ({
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
