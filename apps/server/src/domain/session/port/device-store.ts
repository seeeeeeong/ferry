import type { Device } from '../model/session.js';

export interface DeviceStore {
  list(): readonly Device[];
  find(id: string): Device | undefined;
  findBySecretHash(secretHash: string): Device | undefined;
  save(device: Device): void;
  remove(id: string): boolean;
}
