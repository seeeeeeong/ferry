import type { DeviceDto, HostState } from '@ferry/contract';

import type { BubbleStatus } from '../features/radar/bubble';
import { ratioOf } from '../lib/ratio';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const waitingCount = (state: HostState, device: DeviceDto): number =>
  state.outbox.filter(
    (item) => item.target === device.id && !item.receivedBy.includes(device.id),
  ).length;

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

const lineOf = (state: HostState, device: DeviceDto, busy: boolean): string => {
  if (device.state === 'pending') {
    return 'Waiting';
  }
  const waiting = waitingCount(state, device);
  if (device.state === 'offline') {
    return waiting > 0 ? `${String(waiting)} waiting` : 'Offline';
  }
  return busy ? 'Sending' : 'Connected';
};

export const bubbleStatus = (
  state: HostState,
  device: DeviceDto,
  picking: boolean,
): BubbleStatus => {
  const progress = progressOf(state, device);
  const line = lineOf(state, device, progress !== undefined);
  return {
    device,
    line,
    progress,
    label:
      picking && device.state !== 'pending'
        ? `Send to ${device.name}`
        : `${device.name}, ${line}`,
  };
};

export const lastSeenText = (device: DeviceDto, now = Date.now()): string => {
  if (device.state === 'online') {
    return 'Connected now';
  }
  const ago = now - Date.parse(device.lastSeenAt);
  if (ago < HOUR_MS) {
    return `Last seen ${String(Math.max(1, Math.round(ago / MINUTE_MS)))} min ago`;
  }
  if (ago < DAY_MS) {
    return `Last seen ${String(Math.round(ago / HOUR_MS))} h ago`;
  }
  return `Last seen ${String(Math.round(ago / DAY_MS))} days ago`;
};
