import { describe, expect, it } from 'vitest';

import { fileBadge } from '../../src/lib/file-badge';

describe('fileBadge', () => {
  it.each([
    ['trip.mov', 'MOV'],
    ['IMG_4021.heic', 'HEIC'],
    ['archive.tar.gz', 'GZ'],
    ['notes.markdown', 'MARK'],
    ['README', 'FILE'],
    ['.env', 'FILE'],
  ])('labels %s as %s', (name, badge) => {
    expect(fileBadge(name)).toBe(badge);
  });
});
