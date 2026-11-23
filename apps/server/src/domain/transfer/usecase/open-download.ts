import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import type { OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';

export class OpenDownload {
  constructor(private readonly outbox: Outbox) {}

  execute(id: string): OutboxItem {
    const item = this.outbox.find(id);
    if (!item) {
      throw new OutboxItemNotFoundError(id);
    }
    return item;
  }
}
