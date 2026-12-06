import { isOfferedTo, type OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';

export class ListOutbox {
  constructor(private readonly outbox: Outbox) {}

  execute(deviceId: string): readonly OutboxItem[] {
    return this.outbox.list().filter((item) => isOfferedTo(item, deviceId));
  }
}
