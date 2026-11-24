import { benchSourcePath, ROUTES } from '@ferry/contract';

import { HttpError } from './http-client';

const MEBIBYTE = 1024 * 1024;
const NOT_FOUND = 404;
const BENCH_OFF = 'Start ferry with --bench on the Mac to run the speed test.';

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

const zeros = (bytes: number): Blob => {
  const chunk = new Uint8Array(MEBIBYTE);
  const parts = Array.from(
    { length: Math.ceil(bytes / MEBIBYTE) },
    (_, index) =>
      index * MEBIBYTE + MEBIBYTE <= bytes
        ? chunk
        : chunk.subarray(0, bytes - index * MEBIBYTE),
  );
  return new Blob(parts);
};

export const measureUpload = async (
  bytes: number,
  now: () => number,
): Promise<number> => {
  const body = zeros(bytes);
  const startedAt = now();
  const response = await fetch(ROUTES.benchSink, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body,
  });
  ensureOk(response);
  await response.arrayBuffer();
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
