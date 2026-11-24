import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';
import type { UploadSession } from '../model/upload-session.js';

export interface TransferEvents {
  uploadProgressed(session: UploadSession): void;
  uploadEnded(id: string): void;
  filesReceived(files: readonly ReceivedFile[]): void;
  outboxChanged(items: readonly OutboxItem[]): void;
  downloadFinished(item: OutboxItem, elapsedMs: number): void;
}
