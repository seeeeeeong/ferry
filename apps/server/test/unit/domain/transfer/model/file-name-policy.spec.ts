import { describe, expect, it } from 'vitest';

import {
  numberedName,
  sanitizeFileName,
} from '../../../../../src/domain/transfer/model/file-name-policy.js';

describe('sanitizeFileName', () => {
  it.each([
    ['photo.heic', 'photo.heic'],
    ['../../etc/passwd', 'passwd'],
    ['C:\\Users\\me\\a.txt', 'a.txt'],
    ['보고서 최종.pdf', '보고서 최종.pdf'],
    ['bad\u0000name\n.txt', 'badname.txt'],
  ])('turns %j into %j', (raw, expected) => {
    expect(sanitizeFileName(raw)).toBe(expected);
  });

  it.each(['', '.', '..', 'dir/', '  '])('rejects %j', (raw) => {
    expect(sanitizeFileName(raw)).toBeUndefined();
  });
});

describe('numberedName', () => {
  it.each([
    ['a.mov', 0, 'a.mov'],
    ['a.mov', 2, 'a (2).mov'],
    ['archive.tar.gz', 1, 'archive.tar (1).gz'],
    ['README', 1, 'README (1)'],
    ['.env', 1, '.env (1)'],
  ])('numbers %s attempt %d as %s', (name, attempt, expected) => {
    expect(numberedName(name, attempt)).toBe(expected);
  });
});
