import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import { isOfferedTo, type OutboxItem } from '../model/transfer-file.js';
import type { Outbox } from '../port/outbox.js';

export interface DownloadRequest {
  readonly id: string;
  readonly deviceId: string;
}

export class OpenDownload {
  constructor(private readonly outbox: Outbox) {}

  execute(request: DownloadRequest): OutboxItem {
    const item = this.outbox.find(request.id);
    if (!item || !isOfferedTo(item, request.deviceId)) {
      throw new OutboxItemNotFoundError(request.id);
    }
    return item;
  }
}
