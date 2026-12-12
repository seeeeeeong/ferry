import type { RemoteDeviceKey } from '../model/remote-key.js';
import type { RemoteKeyStore } from '../port/remote-key-store.js';

export class MemoryRemoteKeyStore implements RemoteKeyStore {
  protected keys: RemoteDeviceKey[] = [];

  constructor(private readonly secret: string) {}

  hostSecret(): string {
    return this.secret;
  }

  deviceKeys(): readonly RemoteDeviceKey[] {
    return this.keys;
  }

  save(key: RemoteDeviceKey): void {
    this.keys = [
      ...this.keys.filter((known) => known.deviceId !== key.deviceId),
      key,
    ];
  }

  remove(deviceId: string): void {
    this.keys = this.keys.filter((known) => known.deviceId !== deviceId);
  }
}
