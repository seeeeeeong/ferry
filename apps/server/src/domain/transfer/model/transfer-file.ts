export interface ReceivedFile {
  readonly name: string;
  readonly size: number;
  readonly elapsedMs: number;
}

export interface OutboxItem {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly source: string;
  readonly offeredAt: Date;
  readonly target: string | undefined;
  readonly receivedBy: readonly string[];
}

export const isOfferedTo = (item: OutboxItem, deviceId: string): boolean =>
  item.target === undefined || item.target === deviceId;

export const markReceivedBy = (
  item: OutboxItem,
  deviceId: string,
): OutboxItem =>
  item.receivedBy.includes(deviceId)
    ? item
    : { ...item, receivedBy: [...item.receivedBy, deviceId] };
