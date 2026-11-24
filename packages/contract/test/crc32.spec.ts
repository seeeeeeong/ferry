import { describe, expect, it } from 'vitest';

import { crc32, formatChecksum, parseChecksum } from '../src/crc32.js';

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(formatChecksum(crc32(bytesOf('123456789')))).toBe('cbf43926');
  });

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
