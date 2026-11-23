import { describe, expect, it } from 'vitest';

import { parseDroppedPaths } from '../../../../src/common/cli/dropped-paths.js';

describe('parseDroppedPaths', () => {
  it.each([
    ['/Users/me/a.mov', ['/Users/me/a.mov']],
    ['/Users/me/My\\ Trip.mov ', ['/Users/me/My Trip.mov']],
    [
      "'/Users/me/My Trip.mov' /tmp/b.png",
      ['/Users/me/My Trip.mov', '/tmp/b.png'],
    ],
    ['"/tmp/c d.txt"', ['/tmp/c d.txt']],
    ["/tmp/it\\'s.txt", ["/tmp/it's.txt"]],
    ['   ', []],
    ["''", []],
  ])('reads %j as %j', (line, expected) => {
    expect(parseDroppedPaths(line)).toEqual(expected);
  });
});
