import type { UploadSession } from '../model/upload-session.js';

export interface UploadStore {
  save(session: UploadSession): void;
  find(id: string): UploadSession | undefined;
  findByFingerprint(fingerprint: string): UploadSession | undefined;
  remove(id: string): void;
  list(): readonly UploadSession[];
}
