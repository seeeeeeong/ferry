import {
  contiguousEnd,
  coversRange,
  totalBytes,
  type ByteRange,
} from './byte-ranges.js';

export type UploadPurpose = 'file' | 'clipboard';

export interface UploadRequest {
  readonly name: string;
  readonly size: number;
  readonly lastModified: number;
  readonly purpose?: UploadPurpose;
  readonly deviceId?: string;
}

export interface UploadSession {
  readonly id: string;
  readonly fingerprint: string;
  readonly name: string;
  readonly size: number;
  readonly purpose: UploadPurpose;
  readonly deviceId?: string;
  readonly received: readonly ByteRange[];
  readonly startedAt: Date;
  readonly touchedAt: Date;
}

export interface ChunkRequest {
  readonly id: string;
  readonly offset: number;
  readonly length: number;
  readonly checksum: number | undefined;
  readonly content: AsyncIterable<Uint8Array>;
}

const IDLE_UPLOAD_MS = 60 * 60 * 1000;

export const fingerprintOf = (request: UploadRequest): string =>
  [
    request.purpose ?? 'file',
    request.name,
    String(request.size),
    String(request.lastModified),
  ].join('\u0000');

export const isAbandoned = (session: UploadSession, now: Date): boolean =>
  now.getTime() - session.touchedAt.getTime() >= IDLE_UPLOAD_MS;

export const isComplete = (session: UploadSession): boolean =>
  coversRange(session.received, { start: 0, end: session.size });

export const resumeOffset = (session: UploadSession): number =>
  contiguousEnd(session.received);

export const missingBytes = (session: UploadSession): number =>
  session.size - totalBytes(session.received);
