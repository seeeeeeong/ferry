import { describe, expect, it } from 'vitest';

import { fileKind } from '../../src/lib/file-kind';

describe('fileKind', () => {
  it.each([
    ['IMG_2041.HEIC', 'image'],
    ['Trip-2026.mov', 'video'],
    ['voice.m4a', 'audio'],
    ['Q4-report.pdf', 'document'],
    ['notes.txt', 'text'],
    ['design-assets.zip', 'archive'],
    ['archive.tar.gz', 'archive'],
    ['installer.pkg', 'other'],
    ['README', 'other'],
    ['.env', 'other'],
  ])('groups %s as %s', (name, kind) => {
    expect(fileKind(name)).toBe(kind);
  });
});
