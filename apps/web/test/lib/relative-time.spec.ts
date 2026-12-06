import { describe, expect, it } from 'vitest';

import { relativeTime } from '../../src/lib/relative-time';

const NOW = new Date(2026, 11, 6, 21, 0).getTime();
const at = (date: Date): string => date.toISOString();

describe('relativeTime', () => {
  it('reads like a person would say it', () => {
    expect(relativeTime(at(new Date(NOW - 20_000)), NOW)).toBe('just now');
    expect(relativeTime(at(new Date(NOW - 5 * 60_000)), NOW)).toBe('5 min ago');
    expect(relativeTime(at(new Date(2026, 11, 6, 18, 30)), NOW)).toBe(
      '2 h ago',
    );
    expect(relativeTime(at(new Date(2026, 11, 5, 23, 0)), NOW)).toBe(
      'yesterday',
    );
    expect(relativeTime(at(new Date(2026, 11, 2, 12, 0)), NOW)).toBe(
      'Wednesday',
    );
    expect(relativeTime(at(new Date(2026, 10, 20, 12, 0)), NOW)).toBe(
      'last week',
    );
  });
});
