import { describe, expect, it } from 'vitest';

import {
  BUBBLE_WIDTH,
  GEOMETRY,
  layoutRadar,
  MIN_DISTANCE,
  type RadarDevice,
} from '../../src/lib/radar-layout';

const devices = (count: number, ring: 1 | 2 = 1): RadarDevice[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `device-${index}`,
    ring,
  }));

describe('layoutRadar', () => {
  it('draws no devices while scanning', () => {
    expect(
      layoutRadar({ width: 328, mode: 'scan', devices: devices(2) }),
    ).toEqual({ placed: [], overflow: [] });
  });

  it('keeps every bubble inside the radar and apart from the others', () => {
    const { placed } = layoutRadar({
      width: 328,
      mode: 'normal',
      devices: [...devices(3), { id: 'old', ring: 2 }],
    });

    expect(placed).toHaveLength(4);
    for (const spot of placed) {
      expect(spot.x - BUBBLE_WIDTH / 2).toBeGreaterThanOrEqual(0);
      expect(spot.x + BUBBLE_WIDTH / 2).toBeLessThanOrEqual(328);
      expect(spot.y).toBeLessThanOrEqual(GEOMETRY.normal.height);
      for (const other of placed.filter((candidate) => candidate !== spot)) {
        expect(
          Math.hypot(other.x - spot.x, other.y - spot.y),
        ).toBeGreaterThanOrEqual(MIN_DISTANCE);
      }
    }
  });

  it('puts the same device in the same place every time', () => {
    const first = layoutRadar({
      width: 328,
      mode: 'normal',
      devices: devices(1),
    });
    const again = layoutRadar({
      width: 328,
      mode: 'normal',
      devices: devices(1),
    });

    expect(again).toEqual(first);
  });

  it('fits a few devices in the popover and lists the rest as overflow', () => {
    const { placed, overflow } = layoutRadar({
      width: 328,
      mode: 'normal',
      devices: devices(12),
    });

    expect(placed.length).toBeGreaterThanOrEqual(4);
    expect(placed.length + overflow.length).toBe(12);
    expect(overflow.length).toBeGreaterThan(0);
  });
});
