import type { UploadSession } from '../model/upload-session.js';
import type { UploadStore } from '../port/upload-store.js';

export class MemoryUploadStore implements UploadStore {
  private readonly sessions = new Map<string, UploadSession>();

  save(session: UploadSession): void {
    this.sessions.set(session.id, session);
  }

  find(id: string): UploadSession | undefined {
    return this.sessions.get(id);
  }

  findByFingerprint(fingerprint: string): UploadSession | undefined {
    return [...this.sessions.values()].find(
      (session) => session.fingerprint === fingerprint,
    );
  }

  remove(id: string): void {
    this.sessions.delete(id);
  }

  list(): readonly UploadSession[] {
    return [...this.sessions.values()];
  }
}
