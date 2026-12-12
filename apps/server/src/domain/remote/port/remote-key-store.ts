import type { RemoteDeviceKey } from '../model/remote-key.js';

export interface RemoteKeyStore {
  hostSecret(): string;
  deviceKeys(): readonly RemoteDeviceKey[];
  save(key: RemoteDeviceKey): void;
  remove(deviceId: string): void;
}
