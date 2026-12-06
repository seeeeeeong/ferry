import type { OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';

export class MemoryOutbox implements Outbox {
  private readonly items = new Map<string, OutboxItem>();

  save(item: OutboxItem): void {
    this.items.set(item.id, item);
  }

  list(): readonly OutboxItem[] {
    return [...this.items.values()];
  }

  find(id: string): OutboxItem | undefined {
    return this.items.get(id);
  }

  remove(id: string): boolean {
    return this.items.delete(id);
  }
}
