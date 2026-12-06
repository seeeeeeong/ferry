import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';
import type { UploadSession } from '../model/upload-session.js';

export interface DownloadReceipt {
  readonly elapsedMs: number;
  readonly deviceId: string;
}

export interface TransferEvents {
  uploadProgressed(session: UploadSession): void;
  uploadEnded(session: UploadSession): void;
  filesReceived(
    files: readonly ReceivedFile[],
    deviceId: string | undefined,
  ): void;
  outboxChanged(items: readonly OutboxItem[]): void;
  downloadFinished(item: OutboxItem, receipt: DownloadReceipt): void;
}
