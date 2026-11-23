import {
  FALLBACK_FILE_NAME,
  sanitizeFileName,
} from '../model/file-name-policy.js';
import { NotAFileError } from '../model/transfer-errors.js';
import type { OutboxItem } from '../model/transfer-file.js';
import type { Clock } from '../port/clock.js';
import type { FileInspector } from '../port/file-inspector.js';
import type { IdGenerator } from '../port/id-generator.js';
import type { Outbox } from '../port/outbox.js';
import type { TransferEvents } from '../port/transfer-events.js';

export interface OfferFileDeps {
  readonly outbox: Outbox;
  readonly inspector: FileInspector;
  readonly ids: IdGenerator;
  readonly events: TransferEvents;
  readonly clock: Clock;
}

export class OfferFile {
  constructor(private readonly deps: OfferFileDeps) {}

  async execute(path: string): Promise<OutboxItem> {
    const info = await this.deps.inspector.inspect(path);
    if (!info?.isFile) {
      throw new NotAFileError(path);
    }
    const item: OutboxItem = {
      id: this.deps.ids.next(),
      name: sanitizeFileName(path) ?? FALLBACK_FILE_NAME,
      size: info.size,
      source: path,
      offeredAt: this.deps.clock.now(),
    };
    this.deps.outbox.add(item);
    this.deps.events.outboxChanged(this.deps.outbox.list());
    return item;
  }
}
