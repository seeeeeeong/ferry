import { DeviceNotFoundError } from '../model/device-errors.js';
import type { DeviceStore } from '../port/device-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface RenameDeviceDeps {
  readonly devices: DeviceStore;
  readonly roster: DeviceRoster;
}

export interface RenameRequest {
  readonly id: string;
  readonly name: string;
}

export class RenameDevice {
  constructor(private readonly deps: RenameDeviceDeps) {}

  execute(request: RenameRequest): void {
    const device = this.deps.devices.find(request.id);
    if (!device) {
      throw new DeviceNotFoundError(request.id);
    }
    this.deps.devices.save({ ...device, name: request.name });
    this.deps.roster.announce();
  }
}
