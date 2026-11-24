import { describe, expect, it } from 'vitest';

import { megabitsPerSecond } from '../../../../../src/domain/bench/model/measurement.js';
import {
  DEFAULT_PROBE_BYTES,
  MAX_PROBE_BYTES,
  probeSize,
} from '../../../../../src/domain/bench/model/probe-size.js';

describe('megabitsPerSecond', () => {
  it('turns bytes and milliseconds into megabits per second', () => {
    expect(megabitsPerSecond(125_000_000, 1000)).toBe(1000);
  });

  it('reports zero when no time passed', () => {
    expect(megabitsPerSecond(10, 0)).toBe(0);
  });
});

describe('probeSize', () => {
  it('uses the requested size', () => {
    expect(probeSize('1048576')).toBe(1_048_576);
  });

  it.each([undefined, 'abc', '-1', '0', '1.5'])(
    'falls back to the default for %j',
    (requested) => {
      expect(probeSize(requested)).toBe(DEFAULT_PROBE_BYTES);
    },
  );

  it('caps the size', () => {
    expect(probeSize(String(MAX_PROBE_BYTES * 2))).toBe(MAX_PROBE_BYTES);
  });
});
