import type { NameRecord } from '../model/local-name.js';

export interface NameAnnouncer {
  announce(record: NameRecord): void;
  stop(): void;
}
