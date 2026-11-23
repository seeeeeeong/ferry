import { describe, expect, it } from 'vitest';

import { formatBytes, formatRate } from '../src/format.js';

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [999, '999 B'],
    [1_500, '1.5 KB'],
    [52_400_000, '52.4 MB'],
    [123_456_789_000, '123 GB'],
  ])('formats %d as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});

describe('formatRate', () => {
  it('divides bytes by elapsed seconds', () => {
    expect(formatRate(100_000_000, 2_000)).toBe('50.0 MB/s');
  });

  it('shows a dash when no time has passed', () => {
    expect(formatRate(10, 0)).toBe('-');
  });
});
