import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';

export interface TransferEvents {
  filesReceived(files: readonly ReceivedFile[]): void;
  outboxChanged(items: readonly OutboxItem[]): void;
  downloadFinished(item: OutboxItem, elapsedMs: number): void;
}
