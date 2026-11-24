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
}
