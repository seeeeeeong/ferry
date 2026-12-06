import {
  initialHostState,
  type DeviceDto,
  type HostState,
} from '@ferry/contract';
import { describe, expect, it } from 'vitest';

import {
  latestBatch,
  pendingDevices,
  radarMode,
  receivingGroups,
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

describe('radarMode', () => {
  it('scans until a device is online or waiting, then shrinks while receiving', () => {
    expect(radarMode(state({ devices: [device('d1', 'offline')] }))).toBe(
      'scan',
    );
    expect(radarMode(state({ devices: [device('d1', 'pending')] }))).toBe(
      'normal',
    );
    expect(
      radarMode(
        state({ devices: [device('d1', 'online')], uploads: [upload] }),
      ),
    ).toBe('compact');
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

describe('latestBatch', () => {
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
