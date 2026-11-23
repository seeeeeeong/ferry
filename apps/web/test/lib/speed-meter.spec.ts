import { describe, expect, it } from 'vitest';

import { SpeedMeter } from '../../src/lib/speed-meter';

describe('SpeedMeter', () => {
  it('reports zero before two samples exist', () => {
    const meter = new SpeedMeter();
    meter.record(0, 0);

    expect(meter.bytesPerSecond()).toBe(0);
  });

  it('measures bytes per second over the window', () => {
    const meter = new SpeedMeter(1000);
    meter.record(0, 0);
    meter.record(500, 5_000_000);
    meter.record(1000, 10_000_000);

    expect(meter.bytesPerSecond()).toBe(10_000_000);
  });

  it('forgets samples older than the window', () => {
    const meter = new SpeedMeter(1000);
    meter.record(0, 0);
    meter.record(100, 50_000_000);
    meter.record(2000, 51_000_000);
    meter.record(2500, 52_000_000);

    expect(meter.bytesPerSecond()).toBe(2_000_000);
  });
});
