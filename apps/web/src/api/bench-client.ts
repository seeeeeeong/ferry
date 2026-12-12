import { benchSourcePath, crc32, ROUTES } from '@skiff/contract';

import { HttpError } from './http-client';

const MEBIBYTE = 1024 * 1024;
const NOT_FOUND = 404;
const BENCH_OFF = 'Start skiff with --bench on the Mac to run the speed test.';

const ensureOk = (response: Response): void => {
  if (response.ok) {
    return;
  }
  const message =
    response.status === NOT_FOUND
      ? BENCH_OFF
      : `Request failed (${String(response.status)})`;
  throw new HttpError(response.status, message);
};

const PROBE_CHUNK_BYTES = 8 * MEBIBYTE;
const DROPPED = 'The connection dropped during the test.';

const postChunk = (bytes: Uint8Array<ArrayBuffer>): Promise<void> =>
  new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', ROUTES.benchSink);
    request.setRequestHeader('content-type', 'application/octet-stream');
    request.addEventListener('load', () => {
      if (request.status === 200) {
        resolve();
        return;
      }
      const message =
        request.status === NOT_FOUND
          ? BENCH_OFF
          : `Request failed (${String(request.status)})`;
      reject(new HttpError(request.status, message));
    });
    request.addEventListener('error', () => {
      reject(new Error(DROPPED));
    });
    request.send(bytes);
  });

const PARALLEL_CHUNKS = 2;

export const measureUpload = async (
  bytes: number,
  now: () => number,
): Promise<number> => {
  const chunk = new Uint8Array(Math.min(bytes, PROBE_CHUNK_BYTES));
  let next = 0;
  const work = async (): Promise<void> => {
    while (next < bytes) {
      const size = Math.min(chunk.byteLength, bytes - next);
      next += size;
      await postChunk(
        size === chunk.byteLength ? chunk : chunk.subarray(0, size),
      );
    }
  };
  const startedAt = now();
  await Promise.all(Array.from({ length: PARALLEL_CHUNKS }, work));
  return now() - startedAt;
};

export const measureDownload = async (
  bytes: number,
  now: () => number,
): Promise<number> => {
  const startedAt = now();
  const response = await fetch(benchSourcePath(bytes), { cache: 'no-store' });
  ensureOk(response);
  const reader = response.body?.getReader();
  for (let read = await reader?.read(); read && !read.done;) {
    read = await reader?.read();
  }
  return now() - startedAt;
};

export const measureChecksum = (
  bytes: number,
  now: () => number,
): Promise<number> => {
  const chunk = new Uint8Array(Math.min(bytes, PROBE_CHUNK_BYTES)).map(
    (_, index) => index & 0xff,
  );
  const startedAt = now();
  let checksum = 0;
  for (let done = 0; done < bytes; done += chunk.byteLength) {
    checksum = crc32(
      chunk.subarray(0, Math.min(chunk.byteLength, bytes - done)),
      checksum,
    );
  }
  return Promise.resolve(now() - startedAt);
};
