import { DeviceNotFoundError } from '../model/device-errors.js';
import type { DeviceConnections } from '../port/device-connections.js';
import type { DeviceStore } from '../port/device-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface ForgetDeviceDeps {
  readonly devices: DeviceStore;
  readonly roster: DeviceRoster;
  readonly connections: DeviceConnections;
}

export class ForgetDevice {
  constructor(private readonly deps: ForgetDeviceDeps) {}

  execute(id: string): void {
    if (!this.deps.devices.remove(id)) {
      throw new DeviceNotFoundError(id);
    }
    this.deps.roster.forget(id);
    this.deps.connections.close(id);
    this.deps.roster.announce();
  }
}
