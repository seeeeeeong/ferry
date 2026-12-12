import { describe, expect, it } from 'vitest';

import { USAGE } from '../../../../src/common/cli/usage.js';

const DESCRIPTION_COLUMN = 25;

const optionLines = USAGE.split('\n').filter((line) => /^\s+-/.test(line));

describe('USAGE', () => {
  it('starts every option description in the same column', () => {
    const misaligned = optionLines.filter((line) => {
      const option = line.slice(0, DESCRIPTION_COLUMN);
      const description = line.slice(DESCRIPTION_COLUMN);
      const optionOnly = description.trim() === '';
      return (
        !optionOnly && (!option.endsWith(' ') || description.startsWith(' '))
      );
    });

    expect(misaligned).toEqual([]);
  });
});
