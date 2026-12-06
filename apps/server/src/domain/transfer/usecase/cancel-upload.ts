import type { PartStorage } from '../port/part-storage.js';
import type { TransferEvents } from '../port/transfer-events.js';
import type { UploadStore } from '../port/upload-store.js';

export interface CancelUploadDeps {
  readonly store: UploadStore;
  readonly parts: PartStorage;
  readonly events: TransferEvents;
}

export class CancelUpload {
  constructor(private readonly deps: CancelUploadDeps) {}

  async execute(id: string): Promise<void> {
    const session = this.deps.store.find(id);
    if (!session) {
      return;
    }
    this.deps.store.remove(id);
    await this.deps.parts.remove(id);
    this.deps.events.uploadEnded(session);
  }
}
