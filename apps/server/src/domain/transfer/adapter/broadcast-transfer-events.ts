import type { HostEvent, ServerEvent } from '@skiff/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import { totalBytes } from '../model/byte-ranges.js';
import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';
import type { UploadSession } from '../model/upload-session.js';
import type {
  DownloadReceipt,
  TransferEvents,
} from '../port/transfer-events.js';
import { toHostOutboxItemDto, toReceivedFileDto } from './transfer-dto.js';

export interface TransferEventStreams {
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
}

const fromDevice = (deviceId: string | undefined): { deviceId?: string } =>
  deviceId === undefined ? {} : { deviceId };

export class BroadcastTransferEvents implements TransferEvents {
  constructor(private readonly streams: TransferEventStreams) {}

  uploadProgressed(session: UploadSession): void {
    this.streams.host.publish({
      type: 'upload-progress',
      id: session.id,
      name: session.name,
      receivedBytes: totalBytes(session.received),
      totalBytes: session.size,
      ...fromDevice(session.deviceId),
    });
  }

  uploadEnded(session: UploadSession): void {
    this.streams.host.publish({
      type: 'upload-ended',
      id: session.id,
      ...fromDevice(session.deviceId),
    });
  }

  filesReceived(
    files: readonly ReceivedFile[],
    deviceId: string | undefined,
  ): void {
    this.streams.phone.publish({
      type: 'files-received',
      files: files.map(toReceivedFileDto),
    });
    this.streams.host.publish({
      type: 'files-received',
      files: files.map(({ name, size, elapsedMs }) => ({
        name,
        size,
        elapsedMs,
      })),
      ...fromDevice(deviceId),
    });
  }

  outboxChanged(items: readonly OutboxItem[]): void {
    this.streams.phone.publish({ type: 'outbox-changed' });
    this.streams.host.publish({
      type: 'outbox-changed',
      items: items.map(toHostOutboxItemDto),
    });
  }

  downloadFinished(item: OutboxItem, receipt: DownloadReceipt): void {
    this.streams.host.publish({
      type: 'download-finished',
      id: item.id,
      name: item.name,
      size: item.size,
      elapsedMs: receipt.elapsedMs,
      deviceId: receipt.deviceId,
    });
  }
}
