import type { Device } from '../model/session.js';
import type { DeviceStore } from '../port/device-store.js';

export class MemoryDeviceStore implements DeviceStore {
  private readonly devices = new Map<string, Device>();

  constructor(initial: readonly Device[] = []) {
    for (const device of initial) {
      this.devices.set(device.id, device);
    }
  }

  list(): readonly Device[] {
    return [...this.devices.values()];
  }

  find(id: string): Device | undefined {
    return this.devices.get(id);
  }

  findBySecretHash(secretHash: string): Device | undefined {
    return this.list().find((device) => device.secretHash === secretHash);
  }

  save(device: Device): void {
    this.devices.set(device.id, device);
  }

  remove(id: string): boolean {
    return this.devices.delete(id);
  }
}
