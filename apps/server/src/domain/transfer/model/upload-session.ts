export interface UploadRequest {
  readonly name: string;
  readonly size: number;
  readonly lastModified: number;
}

export interface UploadSession {
  readonly id: string;
  readonly fingerprint: string;
  readonly name: string;
  readonly size: number;
  readonly offset: number;
  readonly startedAt: Date;
  readonly touchedAt: Date;
}

export interface ChunkRequest {
  readonly id: string;
  readonly offset: number;
  readonly checksum: number | undefined;
  readonly content: AsyncIterable<Uint8Array>;
}

const IDLE_UPLOAD_MS = 60 * 60 * 1000;

export const fingerprintOf = (request: UploadRequest): string =>
  [request.name, String(request.size), String(request.lastModified)].join(
    '\u0000',
  );

export const isAbandoned = (session: UploadSession, now: Date): boolean =>
  now.getTime() - session.touchedAt.getTime() >= IDLE_UPLOAD_MS;

export const isComplete = (session: UploadSession): boolean =>
  session.offset === session.size;
