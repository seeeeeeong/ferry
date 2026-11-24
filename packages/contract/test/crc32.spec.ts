import { crc32 as zlibCrc32 } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { crc32, formatChecksum, parseChecksum } from '../src/crc32.js';

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(formatChecksum(crc32(bytesOf('123456789')))).toBe('cbf43926');
  });

  it.each([0, 1, 7, 8, 9, 1000, 65_537])(
    'matches zlib on %i pseudo-random bytes',
    (length) => {
      const bytes = Uint8Array.from(
        { length },
        (_, index) => (index * 2_654_435_761) >>> 24,
      );

      expect(crc32(bytes)).toBe(zlibCrc32(bytes));
    },
  );

  it('continues from a previous value', () => {
    const whole = crc32(bytesOf('hello world'));
    const split = crc32(bytesOf(' world'), crc32(bytesOf('hello')));

    expect(split).toBe(whole);
  });

  it('reads back what it formats and rejects anything else', () => {
    expect(parseChecksum('0000abcd')).toBe(0xab_cd);
    expect(parseChecksum('xyz')).toBeUndefined();
    expect(parseChecksum(undefined)).toBeUndefined();
  });
});
