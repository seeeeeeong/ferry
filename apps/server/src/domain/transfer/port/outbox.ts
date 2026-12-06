import type { OutboxItem } from '../model/transfer-file.js';

export interface Outbox {
  save(item: OutboxItem): void;
  list(): readonly OutboxItem[];
  find(id: string): OutboxItem | undefined;
  remove(id: string): boolean;
}
