import { describe, expect, it } from 'vitest';

import { ByteBudget } from '../../src/lib/byte-budget';

const flush = (): Promise<void> =>
  new Promise((resolve) => setImmediate(resolve));

const track = (promise: Promise<void>): { granted: boolean } => {
  const state = { granted: false };
  void promise.then(() => {
    state.granted = true;
  });
  return state;
};

describe('ByteBudget', () => {
  it('grants requests while they fit and holds the rest', async () => {
    const budget = new ByteBudget(16);
    const first = track(budget.acquire(8));
    const second = track(budget.acquire(8));
    const third = track(budget.acquire(8));
    await flush();

    expect([first.granted, second.granted, third.granted]).toEqual([
      true,
      true,
      false,
    ]);

    budget.release(8);
    await flush();
    expect(third.granted).toBe(true);
  });

  it('grants in arrival order so a large request is not starved', async () => {
    const budget = new ByteBudget(16);
    await budget.acquire(10);
    const large = track(budget.acquire(10));
    const small = track(budget.acquire(2));
    await flush();

    expect([large.granted, small.granted]).toEqual([false, false]);

    budget.release(10);
    await flush();
    expect([large.granted, small.granted]).toEqual([true, true]);
  });

  it('grants a request larger than the budget when nothing else is held', async () => {
    const budget = new ByteBudget(16);
    const huge = track(budget.acquire(32));
    await flush();

    expect(huge.granted).toBe(true);
  });
});
