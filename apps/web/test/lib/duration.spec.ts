import { describe, expect, it } from 'vitest';

import { formatDuration, remainingTime } from '../../src/lib/duration';

describe('formatDuration', () => {
  it.each([
    [0, '0.0s'],
    [340, '0.3s'],
    [9_940, '9.9s'],
    [12_400, '12s'],
    [65_000, '1m 05s'],
    [-5, '0.0s'],
  ])('formats %d ms as %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe('remainingTime', () => {
  it('divides what is left by the current speed', () => {
    expect(remainingTime(100_000_000, 10_000_000)).toBe('10s');
    expect(remainingTime(1_500_000, 1_000_000)).toBe('1.5s');
  });

  it('shows a dash while the speed is unknown', () => {
    expect(remainingTime(10, 0)).toBe('-');
  });
});
