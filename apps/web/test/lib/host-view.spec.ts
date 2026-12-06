import {
  initialHostState,
  type DeviceDto,
  type HostState,
} from '@ferry/contract';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  activityEntries,
  isWaiting,
  latestBatch,
  pendingDevices,
  receivingGroups,
  slotItems,
} from '../../src/lib/host-view';

const device = (id: string, state: DeviceDto['state']): DeviceDto => ({
  id,
  name: id,
  kind: 'iphone',
  state,
  lastSeenAt: `2026-12-06T10:00:0${id.length}.000Z`,
});

const received = (name: string, at: string, deviceId = 'd1') => ({
  kind: 'received' as const,
  name,
  size: 10,
  elapsedMs: 5,
  deviceId,
  at,
});

const upload = {
  id: 'u1',
  name: 'a.mov',
  receivedBytes: 5,
  totalBytes: 10,
  deviceId: 'd1',
};

const state = (patch: Partial<HostState>): HostState => ({
  ...initialHostState,
  ...patch,
});

describe('isWaiting', () => {
  it('waits until a device is online or asking to join', () => {
    expect(isWaiting(state({ devices: [device('d1', 'offline')] }))).toBe(true);
    expect(isWaiting(state({ devices: [device('d1', 'pending')] }))).toBe(
      false,
    );
    expect(isWaiting(state({ devices: [device('d1', 'online')] }))).toBe(false);
  });
});

describe('pendingDevices', () => {
  it('lists the oldest request first', () => {
    expect(
      pendingDevices(
        state({ devices: [device('long', 'pending'), device('a', 'pending')] }),
      ).map((entry) => entry.id),
    ).toEqual(['a', 'long']);
  });
});

describe('receivingGroups', () => {
  it('groups uploads by the device sending them', () => {
    const other = { ...upload, id: 'u2', deviceId: 'd2' };

    expect(receivingGroups(state({ uploads: [upload, other] }))).toEqual([
      { deviceId: 'd1', files: [upload], receivedBytes: 5, totalBytes: 10 },
      { deviceId: 'd2', files: [other], receivedBytes: 5, totalBytes: 10 },
    ]);
  });
});

const atFixedTime = (): void => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T10:01:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });
};

describe('latestBatch', () => {
  atFixedTime();

  const recent = [
    received('b.heic', '2026-12-06T10:00:30.000Z'),
    received('a.mov', '2026-12-06T10:00:10.000Z'),
    received('old.txt', '2026-12-06T09:50:00.000Z'),
  ];

  it('collects the files one device just sent', () => {
    expect(
      latestBatch(state({ recent }), undefined)?.files.map((f) => f.name),
    ).toEqual(['b.heic', 'a.mov']);
  });

  it('hides once dismissed or while more is arriving', () => {
    expect(
      latestBatch(state({ recent }), '2026-12-06T10:00:30.000Z'),
    ).toBeUndefined();
    expect(
      latestBatch(state({ recent, uploads: [upload] }), undefined),
    ).toBeUndefined();
  });
});

describe('slotItems', () => {
  it('puts a problem first, then approvals, transfers and the last batch', () => {
    const items = slotItems(
      state({ devices: [device('t', 'pending')], uploads: [upload] }),
      { dismissedAt: undefined, problem: 'ferry has quit.' },
    );

    expect(items.map((item) => item.kind)).toEqual([
      'problem',
      'approval',
      'receiving',
    ]);
  });
});

describe('activityEntries', () => {
  atFixedTime();
  const offered = {
    id: 'o1',
    name: 'Quote.pdf',
    size: 3,
    offeredAt: '2026-12-06T10:00:40.000Z',
    receivedBy: ['d1'],
  };
  const sent = {
    kind: 'sent' as const,
    name: 'Quote.pdf',
    size: 3,
    elapsedMs: 1,
    deviceId: 'd1',
    at: '2026-12-06T10:00:50.000Z',
  };

  it('merges offered files and history, newest first, without repeating a file', () => {
    const entries = activityEntries(
      state({
        outbox: [offered],
        recent: [sent, received('a.mov', '2026-12-06T10:00:10.000Z')],
      }),
      { hide: undefined, live: false },
    );

    expect(entries.map((entry) => `${entry.kind} ${entry.name}`)).toEqual([
      'offered Quote.pdf',
      'received a.mov',
    ]);
  });

  it('hides the batch shown in the done card and adds live rows on request', () => {
    const recent = [received('b.heic', '2026-12-06T10:00:30.000Z')];
    const batch = latestBatch(state({ recent }), undefined);

    expect(
      activityEntries(state({ recent }), { hide: batch, live: false }),
    ).toEqual([]);
    expect(
      activityEntries(state({ uploads: [upload] }), {
        hide: undefined,
        live: true,
      })[0]?.kind,
    ).toBe('live');
  });
});
