import type { DeviceDto, HostState } from '@skiff/contract';

import type { DeviceView } from '../features/devices/device-status';
import { ratioOf } from '../lib/ratio';
import { relativeTime } from '../lib/relative-time';

const ORDER: Record<DeviceDto['state'], number> = {
  online: 0,
  pending: 1,
  offline: 2,
};

const progressOf = (
  state: HostState,
  device: DeviceDto,
): number | undefined => {
  const uploads = state.uploads.filter(
    (upload) => upload.deviceId === device.id,
  );
  if (uploads.length === 0) {
    return undefined;
  }
  const done = uploads.reduce((sum, upload) => sum + upload.receivedBytes, 0);
  const total = uploads.reduce((sum, upload) => sum + upload.totalBytes, 0);
  return ratioOf(done, total);
};

export const lastSeenText = (device: DeviceDto, now = Date.now()): string =>
  device.state === 'online'
    ? 'Connected now'
    : `Last seen ${relativeTime(device.lastSeenAt, now)}`;

const describe = (
  device: DeviceDto,
  busy: boolean,
): { label: string; title: string } => {
  if (device.state === 'pending') {
    return {
      label: `${device.name}, waiting for approval`,
      title: 'See the request above',
    };
  }
  if (device.state === 'offline') {
    const seen = lastSeenText(device);
    return {
      label: `${device.name}, offline, ${seen.toLowerCase()}`,
      title: `Offline. ${seen}`,
    };
  }
  return {
    label: `${device.name}, ${busy ? 'receiving' : 'connected'}`,
    title: 'Connected. Drop files here or click to choose',
  };
};

export interface DeviceViewOptions {
  readonly hot: string | undefined;
}

export const deviceViews = (
  state: HostState,
  options: DeviceViewOptions,
): DeviceView[] =>
  state.devices
    .toSorted((a, b) => ORDER[a.state] - ORDER[b.state])
    .map((device) => {
      const progress = progressOf(state, device);
      return {
        device,
        progress,
        hot: device.id === options.hot,
        ...describe(device, progress !== undefined),
      };
    });
