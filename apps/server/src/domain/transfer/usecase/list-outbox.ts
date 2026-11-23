import type { OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';

export class ListOutbox {
  constructor(private readonly outbox: Outbox) {}

  execute(): readonly OutboxItem[] {
    return this.outbox.list();
  }
}
