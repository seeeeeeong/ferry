import type { DeviceDto, HostEvent } from '@skiff/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { DeviceView } from '../model/session.js';
import type { DeviceEvents } from '../port/device-events.js';

const toDeviceDto = (device: DeviceView): DeviceDto => ({
  id: device.id,
  name: device.name,
  kind: device.kind,
  state: device.state,
  lastSeenAt: device.lastSeenAt.toISOString(),
  ...(device.code === undefined ? {} : { code: device.code }),
});

export class BroadcastDeviceEvents implements DeviceEvents {
  constructor(private readonly host: EventStream<HostEvent>) {}

  devicesChanged(devices: readonly DeviceView[]): void {
    this.host.publish({
      type: 'devices-changed',
      devices: devices.map(toDeviceDto),
    });
  }
}
