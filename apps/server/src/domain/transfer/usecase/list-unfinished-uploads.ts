import { totalBytes } from '../model/byte-ranges.js';
import type { UploadSession } from '../model/upload-session.js';
import type { UploadStore } from '../port/upload-store.js';

export class ListUnfinishedUploads {
  constructor(private readonly store: UploadStore) {}

  execute(): readonly UploadSession[] {
    return this.store
      .list()
      .filter(
        (session) =>
          session.purpose === 'file' && totalBytes(session.received) > 0,
      )
      .toSorted((a, b) => b.touchedAt.getTime() - a.touchedAt.getTime());
  }
}
