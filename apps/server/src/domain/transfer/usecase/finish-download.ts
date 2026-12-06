import { markReceivedBy, type OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';
import type {
  DownloadReceipt,
  TransferEvents,
} from '../port/transfer-events.js';

export interface FinishDownloadDeps {
  readonly outbox: Outbox;
  readonly events: TransferEvents;
}

export class FinishDownload {
  constructor(private readonly deps: FinishDownloadDeps) {}

  execute(item: OutboxItem, receipt: DownloadReceipt): void {
    this.deps.events.downloadFinished(item, receipt);
    const current = this.deps.outbox.find(item.id);
    if (!current || current.receivedBy.includes(receipt.deviceId)) {
      return;
    }
    this.deps.outbox.save(markReceivedBy(current, receipt.deviceId));
    this.deps.events.outboxChanged(this.deps.outbox.list());
  }
}
