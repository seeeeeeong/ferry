import type { OutboxItemDto, ReceivedFileDto } from '@ferry/contract';

import type { OutboxItem, ReceivedFile } from '../model/transfer-file.js';

export const toOutboxItemDto = (item: OutboxItem): OutboxItemDto => ({
  id: item.id,
  name: item.name,
  size: item.size,
  offeredAt: item.offeredAt.toISOString(),
});

export const toReceivedFileDto = (file: ReceivedFile): ReceivedFileDto => ({
  name: file.name,
  size: file.size,
});
