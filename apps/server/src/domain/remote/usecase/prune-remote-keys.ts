import type { DeviceStore } from '../../session/port/device-store.js';
import type { RemoteKeyStore } from '../port/remote-key-store.js';

export interface PruneRemoteKeysDeps {
  readonly keys: RemoteKeyStore;
  readonly devices: DeviceStore;
}

export class PruneRemoteKeys {
  constructor(private readonly deps: PruneRemoteKeysDeps) {}

  execute(): void {
    const known = new Set(this.deps.devices.list().map((device) => device.id));
    for (const key of this.deps.keys.deviceKeys()) {
      if (!known.has(key.deviceId)) {
        this.deps.keys.remove(key.deviceId);
      }
    }
  }
}
