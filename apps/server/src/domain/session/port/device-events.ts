import type { DeviceView } from '../model/session.js';

export interface DeviceEvents {
  devicesChanged(devices: readonly DeviceView[]): void;
}
