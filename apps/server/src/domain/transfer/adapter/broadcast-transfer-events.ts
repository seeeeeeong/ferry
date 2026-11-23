import { formatBytes, formatRate, type ServerEvent } from '@localdrop/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';
import type { TransferEvents } from '../port/transfer-events.js';
import { toOutboxItemDto, toReceivedFileDto } from './transfer-dto.js';

export class BroadcastTransferEvents implements TransferEvents {
  constructor(
    private readonly stream: EventStream<ServerEvent>,
    private readonly log: (line: string) => void,
  ) {}

  filesReceived(files: readonly ReceivedFile[]): void {
    for (const file of files) {
      this.log(
        `Received ${file.name} (${formatBytes(file.size)}, ${formatRate(file.size, file.elapsedMs)})`,
      );
    }
    this.stream.publish({
      type: 'files-received',
      files: files.map(toReceivedFileDto),
    });
  }

  outboxChanged(items: readonly OutboxItem[]): void {
    const latest = items.at(-1);
    if (latest) {
      this.log(`Offered ${latest.name} (${formatBytes(latest.size)})`);
    }
    this.stream.publish({
      type: 'outbox-changed',
      items: items.map(toOutboxItemDto),
    });
  }
}
