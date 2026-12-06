import { isDeviceStale } from '../model/device-policy.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';

export interface PruneStaleDevicesDeps {
  readonly devices: DeviceStore;
  readonly clock: Clock;
}

export class PruneStaleDevices {
  constructor(private readonly deps: PruneStaleDevicesDeps) {}

  execute(): void {
    const now = this.deps.clock.now();
    for (const device of this.deps.devices.list()) {
      if (isDeviceStale(device, now)) {
        this.deps.devices.remove(device.id);
      }
    }
  }
}
