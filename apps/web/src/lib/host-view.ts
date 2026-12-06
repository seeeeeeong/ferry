import type {
  DeviceDto,
  HostState,
  RecentEntry,
  UploadProgressDto,
} from '@ferry/contract';

import type { RadarMode } from './radar-layout';

const BATCH_WINDOW_MS = 60_000;

export interface ReceivingGroup {
  readonly deviceId: string | undefined;
  readonly files: readonly UploadProgressDto[];
  readonly receivedBytes: number;
  readonly totalBytes: number;
}

export type ReceivedEntry = Extract<RecentEntry, { kind: 'received' }>;

export interface ReceivedBatch {
  readonly deviceId: string | undefined;
  readonly files: readonly ReceivedEntry[];
  readonly at: string;
}

export const isPresent = (device: DeviceDto): boolean =>
  device.state === 'online' || device.state === 'pending';

export const radarMode = (state: HostState): RadarMode => {
  if (!state.devices.some(isPresent)) {
    return 'scan';
  }
  return state.uploads.length > 0 ? 'compact' : 'normal';
};

export const onlineDevices = (state: HostState): readonly DeviceDto[] =>
  state.devices.filter((device) => device.state === 'online');

export const pendingDevices = (state: HostState): readonly DeviceDto[] =>
  state.devices
    .filter((device) => device.state === 'pending')
    .toSorted((a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt));

export const deviceName = (state: HostState, id: string | undefined): string =>
  state.devices.find((device) => device.id === id)?.name ?? 'a phone';

export const receivingGroups = (
  state: HostState,
): readonly ReceivingGroup[] => {
  const groups = new Map<string | undefined, UploadProgressDto[]>();
  for (const upload of state.uploads) {
    groups.set(upload.deviceId, [
      ...(groups.get(upload.deviceId) ?? []),
      upload,
    ]);
  }
  return [...groups].map(([deviceId, files]) => ({
    deviceId,
    files,
    receivedBytes: files.reduce((sum, file) => sum + file.receivedBytes, 0),
    totalBytes: files.reduce((sum, file) => sum + file.totalBytes, 0),
  }));
};

const isReceived = (entry: RecentEntry | undefined): entry is ReceivedEntry =>
  entry?.kind === 'received';

const isShowable = (
  state: HostState,
  first: ReceivedEntry,
  dismissedAt: string | undefined,
): boolean =>
  state.uploads.length === 0 &&
  (dismissedAt === undefined || dismissedAt < first.at);

export const latestBatch = (
  state: HostState,
  dismissedAt: string | undefined,
): ReceivedBatch | undefined => {
  const [first] = state.recent;
  if (!isReceived(first) || !isShowable(state, first, dismissedAt)) {
    return undefined;
  }
  const start = Date.parse(first.at) - BATCH_WINDOW_MS;
  const files: ReceivedEntry[] = [];
  for (const entry of state.recent) {
    if (
      !isReceived(entry) ||
      entry.deviceId !== first.deviceId ||
      Date.parse(entry.at) < start
    ) {
      break;
    }
    files.push(entry);
  }
  return { deviceId: first.deviceId, files, at: first.at };
};
