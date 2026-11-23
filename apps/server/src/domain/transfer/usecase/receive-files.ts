import {
  FALLBACK_FILE_NAME,
  MAX_NAME_ATTEMPTS,
  numberedName,
  sanitizeFileName,
} from '../model/file-name-policy.js';
import { NoAvailableNameError } from '../model/transfer-errors.js';
import type { IncomingFile, ReceivedFile } from '../model/transfer-file.js';
import type { Clock } from '../port/clock.js';
import type { FileStorage } from '../port/file-storage.js';
import type { TransferEvents } from '../port/transfer-events.js';

export interface ReceiveFilesDeps {
  readonly storage: FileStorage;
  readonly events: TransferEvents;
  readonly clock: Clock;
}

export class ReceiveFiles {
  constructor(private readonly deps: ReceiveFilesDeps) {}

  async execute(files: AsyncIterable<IncomingFile>): Promise<ReceivedFile[]> {
    const received: ReceivedFile[] = [];
    for await (const file of files) {
      received.push(await this.save(file));
    }
    if (received.length > 0) {
      this.deps.events.filesReceived(received);
    }
    return received;
  }

  private async save(file: IncomingFile): Promise<ReceivedFile> {
    const startedAt = this.deps.clock.now().getTime();
    const baseName = sanitizeFileName(file.fileName) ?? FALLBACK_FILE_NAME;
    for (let attempt = 0; attempt < MAX_NAME_ATTEMPTS; attempt++) {
      const name = numberedName(baseName, attempt);
      const result = await this.deps.storage.createNew(name, file.content);
      if (result.status === 'saved') {
        const elapsedMs = this.deps.clock.now().getTime() - startedAt;
        return { name, size: result.size, elapsedMs };
      }
    }
    throw new NoAvailableNameError(baseName);
  }
}
