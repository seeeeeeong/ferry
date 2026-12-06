import {
  FALLBACK_FILE_NAME,
  sanitizeFileName,
} from '../model/file-name-policy.js';
import { NotEnoughSpaceError } from '../model/transfer-errors.js';
import {
  fingerprintOf,
  isAbandoned,
  missingBytes,
  type UploadRequest,
  type UploadSession,
} from '../model/upload-session.js';
import type { Clock } from '../port/clock.js';
import type { IdGenerator } from '../port/id-generator.js';
import type { PartStorage } from '../port/part-storage.js';
import type { TransferEvents } from '../port/transfer-events.js';
import type { UploadStore } from '../port/upload-store.js';

export interface StartUploadDeps {
  readonly store: UploadStore;
  readonly parts: PartStorage;
  readonly ids: IdGenerator;
  readonly events: TransferEvents;
  readonly clock: Clock;
}

export class StartUpload {
  constructor(private readonly deps: StartUploadDeps) {}

  async execute(request: UploadRequest): Promise<UploadSession> {
    const now = this.deps.clock.now();
    await this.dropAbandoned(now);
    const fingerprint = fingerprintOf(request);
    const existing = this.deps.store.findByFingerprint(fingerprint);
    await this.ensureSpace(existing ? missingBytes(existing) : request.size);
    if (existing) {
      this.deps.events.uploadProgressed(existing);
      return existing;
    }
    const session: UploadSession = {
      id: this.deps.ids.next(),
      fingerprint,
      name: sanitizeFileName(request.name) ?? FALLBACK_FILE_NAME,
      size: request.size,
      purpose: request.purpose ?? 'file',
      ...(request.deviceId === undefined ? {} : { deviceId: request.deviceId }),
      received: [],
      startedAt: now,
      touchedAt: now,
    };
    await this.deps.parts.create(session.id);
    this.deps.store.save(session);
    this.deps.events.uploadProgressed(session);
    return session;
  }

  private async ensureSpace(needed: number): Promise<void> {
    const available = await this.deps.parts.availableBytes();
    if (needed > available) {
      throw new NotEnoughSpaceError(needed, available);
    }
  }

  private async dropAbandoned(now: Date): Promise<void> {
    for (const session of this.deps.store.list()) {
      if (isAbandoned(session, now)) {
        this.deps.store.remove(session.id);
        await this.deps.parts.remove(session.id);
        this.deps.events.uploadEnded(session);
      }
    }
  }
}
