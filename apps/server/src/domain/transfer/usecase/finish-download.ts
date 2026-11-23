import type { OutboxItem } from '../model/transfer-file.js';
import type { TransferEvents } from '../port/transfer-events.js';

export class FinishDownload {
  constructor(private readonly events: TransferEvents) {}

  execute(item: OutboxItem, elapsedMs: number): void {
    this.events.downloadFinished(item, elapsedMs);
  }
}
