import { formatBytes, type HostState } from '@ferry/contract';

import type { ActivityRowView } from '../features/activity/activity-view';
import { deviceName, type ActivityEntry } from '../lib/host-view';
import { relativeTime } from '../lib/relative-time';

export interface ActivityHandlers {
  readonly reveal: (name: string) => void;
  readonly withdraw: (id: string) => void;
}

const DIRECTION: Record<ActivityEntry['kind'], string> = {
  received: 'From',
  sent: 'To',
  offered: 'Offered to',
  text: 'Text from',
  image: 'Image from',
  error: 'Failed',
  live: 'Receiving from',
};

const TILE_NAMES: Partial<Record<ActivityEntry['kind'], string>> = {
  text: 'text.txt',
  image: 'image.png',
  error: 'error',
};

const who = (state: HostState, entry: ActivityEntry): string => {
  if (entry.kind === 'offered') {
    return entry.deviceId === undefined
      ? 'any device'
      : deviceName(state, entry.deviceId);
  }
  return deviceName(state, entry.deviceId);
};

const subLine = (state: HostState, entry: ActivityEntry): string => {
  const when = relativeTime(entry.at);
  if (entry.kind === 'error') {
    return `Failed, ${when}`;
  }
  const received = entry.outbox?.receivedBy ?? [];
  return entry.kind === 'offered' && received.length > 0
    ? `Received by ${received.map((id) => deviceName(state, id)).join(', ')}, ${when}`
    : `${DIRECTION[entry.kind]} ${who(state, entry)}, ${when}`;
};

const actionOf = (entry: ActivityEntry, handlers: ActivityHandlers) => {
  const { outbox } = entry;
  if (outbox) {
    return {
      label: 'Stop offering',
      description: `Stop offering ${entry.name}`,
      reveal: false,
      run: () => {
        handlers.withdraw(outbox.id);
      },
    };
  }
  if (entry.kind === 'received' || entry.kind === 'image') {
    return {
      label: 'Show in Finder',
      description: `Show ${entry.name} in Finder`,
      reveal: true,
      run: () => {
        handlers.reveal(entry.name);
      },
    };
  }
  return undefined;
};

export const activityRows = (
  state: HostState,
  entries: readonly ActivityEntry[],
  handlers: ActivityHandlers,
): ActivityRowView[] =>
  entries.map((entry) => ({
    key: entry.key,
    name: entry.name,
    tileName: TILE_NAMES[entry.kind] ?? entry.name,
    sub: subLine(state, entry),
    device:
      entry.kind === 'error'
        ? 'Failed'
        : `${DIRECTION[entry.kind]} ${who(state, entry)}`,
    size: entry.size === undefined ? '' : formatBytes(entry.size),
    when: relativeTime(entry.at),
    live: entry.kind === 'live',
    failed: entry.kind === 'error',
    action: actionOf(entry, handlers),
  }));
