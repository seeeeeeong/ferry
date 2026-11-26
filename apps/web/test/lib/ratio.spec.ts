import { describe, expect, it } from 'vitest';

import { percentOf, ratioOf } from '../../src/lib/ratio';

describe('ratioOf', () => {
  it.each([
    [50, 200, 0.25],
    [200, 200, 1],
    [300, 200, 1],
    [-5, 200, 0],
    [10, 0, 0],
  ])('turns %d of %d into %d', (done, total, ratio) => {
    expect(ratioOf(done, total)).toBe(ratio);
  });
});

describe('percentOf', () => {
  it.each([
    [0, '0%'],
    [0.629, '62%'],
    [0.999, '99%'],
    [1, '100%'],
    [1.4, '100%'],
  ])('shows %d as %s', (ratio, text) => {
    expect(percentOf(ratio)).toBe(text);
  });
});
