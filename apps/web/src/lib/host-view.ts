import type {
  DeviceDto,
  HostOutboxItemDto,
  HostState,
  RecentEntry,
  UploadProgressDto,
} from '@skiff/contract';

const BATCH_WINDOW_MS = 60_000;
const FRESH_MS = 5 * 60_000;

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

export interface SentBatch {
  readonly target: string | undefined;
  readonly items: readonly HostOutboxItemDto[];
  readonly at: string;
}

export type SlotItem =
  | { readonly kind: 'problem'; readonly key: string; readonly message: string }
  | {
      readonly kind: 'approval';
      readonly key: string;
      readonly device: DeviceDto;
    }
  | {
      readonly kind: 'receiving';
      readonly key: string;
      readonly group: ReceivingGroup;
    }
  | {
      readonly kind: 'done';
      readonly key: string;
      readonly batch: ReceivedBatch;
    }
  | {
      readonly kind: 'sent';
      readonly key: string;
      readonly batch: SentBatch;
    }
  | {
      readonly kind: 'duplicate';
      readonly key: string;
      readonly fresh: DeviceDto;
      readonly old: DeviceDto;
    };

export type ActivityKind =
  'received' | 'sent' | 'offered' | 'text' | 'image' | 'error' | 'live';

export interface ActivityEntry {
  readonly key: string;
  readonly kind: ActivityKind;
  readonly name: string;
  readonly size: number | undefined;
  readonly deviceId: string | undefined;
  readonly at: string;
  readonly outbox?: HostOutboxItemDto;
}

export interface SlotContext {
  readonly dismissedAt: string | undefined;
  readonly problem: string | undefined;
  readonly keptApart?: ReadonlySet<string>;
}

export const isPresent = (device: DeviceDto): boolean =>
  device.state === 'online' || device.state === 'pending';

export const isWaiting = (state: HostState): boolean =>
  !state.devices.some(isPresent);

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
  Date.now() - Date.parse(first.at) < FRESH_MS &&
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

const NUMBERED = /^(.+) \d+$/;

export const duplicatePairs = (
  state: HostState,
  keptApart: ReadonlySet<string> = new Set(),
): readonly SlotItem[] =>
  state.devices.flatMap((fresh) => {
    const base = NUMBERED.exec(fresh.name)?.[1];
    const old = state.devices.find(
      (candidate) =>
        candidate.name === base &&
        candidate.kind === fresh.kind &&
        candidate.state === 'offline',
    );
    if (fresh.state !== 'online' || !old || keptApart.has(fresh.id)) {
      return [];
    }
    return [
      { kind: 'duplicate', key: `duplicate-${fresh.id}`, fresh, old } as const,
    ];
  });

const isFresh = (at: string, dismissedAt: string | undefined): boolean =>
  Date.now() - Date.parse(at) < FRESH_MS &&
  (dismissedAt === undefined || dismissedAt < at);

export const latestSent = (
  state: HostState,
  dismissedAt: string | undefined,
): SentBatch | undefined => {
  const [newest] = state.outbox.toSorted((a, b) =>
    b.offeredAt.localeCompare(a.offeredAt),
  );
  if (!newest || !isFresh(newest.offeredAt, dismissedAt)) {
    return undefined;
  }
  const start = Date.parse(newest.offeredAt) - BATCH_WINDOW_MS;
  const items = state.outbox.filter(
    (item) =>
      item.target === newest.target && Date.parse(item.offeredAt) >= start,
  );
  return { target: newest.target, items, at: newest.offeredAt };
};

export const isReachable = (
  state: HostState,
  target: string | undefined,
): boolean =>
  onlineDevices(state).some(
    (device) => target === undefined || device.id === target,
  );

export const isSavedBy = (item: HostOutboxItemDto): boolean =>
  item.target === undefined
    ? item.receivedBy.length > 0
    : item.receivedBy.includes(item.target);

const resultTime = (item: SlotItem): string =>
  item.kind === 'done' || item.kind === 'sent' ? item.batch.at : '';

const resultItems = (
  state: HostState,
  dismissedAt: string | undefined,
): SlotItem[] => {
  const batch = latestBatch(state, dismissedAt);
  const sent = latestSent(state, dismissedAt);
  const items: SlotItem[] = [
    ...(batch
      ? [{ kind: 'done', key: `done-${batch.at}`, batch } as const]
      : []),
    ...(sent
      ? [{ kind: 'sent', key: `sent-${sent.at}`, batch: sent } as const]
      : []),
  ];
  return items.sort((a, b) => resultTime(b).localeCompare(resultTime(a)));
};

export const slotItems = (
  state: HostState,
  context: SlotContext,
): readonly SlotItem[] => {
  return [
    ...(context.problem === undefined
      ? []
      : [
          {
            kind: 'problem',
            key: 'problem',
            message: context.problem,
          } as const,
        ]),
    ...pendingDevices(state).map(
      (device) =>
        ({ kind: 'approval', key: `approval-${device.id}`, device }) as const,
    ),
    ...receivingGroups(state).map(
      (group) =>
        ({
          kind: 'receiving',
          key: `receiving-${group.deviceId ?? ''}`,
          group,
        }) as const,
    ),
    ...duplicatePairs(state, context.keptApart),
    ...resultItems(state, context.dismissedAt),
  ];
};

const fromOutbox = (item: HostOutboxItemDto): ActivityEntry => ({
  key: `outbox-${item.id}`,
  kind: 'offered',
  name: item.name,
  size: item.size,
  deviceId: item.target,
  at: item.offeredAt,
  outbox: item,
});

const RECENT_KINDS: Record<RecentEntry['kind'], ActivityKind> = {
  received: 'received',
  sent: 'sent',
  text: 'text',
  image: 'image',
  error: 'error',
};

const nameOf = (entry: RecentEntry): string => {
  switch (entry.kind) {
    case 'text': {
      return `${String(entry.length)} characters of text`;
    }
    case 'error': {
      return entry.message;
    }
    default: {
      return entry.name;
    }
  }
};

const fromRecent = (entry: RecentEntry, index: number): ActivityEntry => ({
  key: `recent-${String(index)}-${entry.at}`,
  kind: RECENT_KINDS[entry.kind],
  name: nameOf(entry),
  size: 'size' in entry ? entry.size : undefined,
  deviceId: 'deviceId' in entry ? entry.deviceId : undefined,
  at: entry.at,
});

const fromUpload = (upload: UploadProgressDto): ActivityEntry => ({
  key: `live-${upload.id}`,
  kind: 'live',
  name: upload.name,
  size: upload.totalBytes,
  deviceId: upload.deviceId,
  at: new Date().toISOString(),
});

export interface ActivityOptions {
  readonly hide: ReceivedBatch | undefined;
  readonly hideSent?: SentBatch;
  readonly live: boolean;
}

export const activityEntries = (
  state: HostState,
  options: ActivityOptions,
): readonly ActivityEntry[] => {
  const offered = new Set(state.outbox.map((item) => item.name));
  const hidden = new Set(options.hide?.files ?? []);
  const recent = state.recent
    .filter((entry) => !hidden.has(entry as ReceivedEntry))
    .filter((entry) => !(entry.kind === 'sent' && offered.has(entry.name)))
    .map(fromRecent);
  const shownAsSent = new Set(options.hideSent?.items.map((item) => item.id));
  const outbox = state.outbox.filter((item) => !shownAsSent.has(item.id));
  const settled = [...outbox.map(fromOutbox), ...recent].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  return options.live
    ? [...state.uploads.map(fromUpload), ...settled]
    : settled;
};
