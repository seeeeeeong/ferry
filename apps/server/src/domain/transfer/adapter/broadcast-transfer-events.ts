import type { HostEvent, ServerEvent } from '@ferry/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import { totalBytes } from '../model/byte-ranges.js';
import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';
import type { UploadSession } from '../model/upload-session.js';
import type { TransferEvents } from '../port/transfer-events.js';
import { toOutboxItemDto, toReceivedFileDto } from './transfer-dto.js';

export interface TransferEventStreams {
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
}

export class BroadcastTransferEvents implements TransferEvents {
  constructor(private readonly streams: TransferEventStreams) {}

  uploadProgressed(session: UploadSession): void {
    this.streams.host.publish({
      type: 'upload-progress',
      id: session.id,
      name: session.name,
      receivedBytes: totalBytes(session.received),
      totalBytes: session.size,
    });
  }

  uploadEnded(id: string): void {
    this.streams.host.publish({ type: 'upload-ended', id });
  }

  filesReceived(files: readonly ReceivedFile[]): void {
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
    });
  }

  outboxChanged(items: readonly OutboxItem[]): void {
    const event = {
      type: 'outbox-changed',
      items: items.map(toOutboxItemDto),
    } as const;
    this.streams.phone.publish(event);
    this.streams.host.publish(event);
  }

  downloadFinished(item: OutboxItem, elapsedMs: number): void {
    this.streams.host.publish({
      type: 'download-finished',
      id: item.id,
      name: item.name,
      size: item.size,
      elapsedMs,
    });
  }
}
