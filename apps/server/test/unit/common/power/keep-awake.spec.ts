import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeepAwake } from '../../../../src/common/power/keep-awake.js';

const recorder = () => {
  const calls: string[] = [];
  return {
    calls,
    blocker: {
      start: () => {
        calls.push('start');
      },
      stop: () => {
        calls.push('stop');
      },
    },
  };
};

afterEach(() => {
  vi.useRealTimers();
});

describe('KeepAwake', () => {
  it('blocks sleep once while transfers overlap', () => {
    const { calls, blocker } = recorder();
    const awake = new KeepAwake({ blocker, lingerMs: 1000 });

    awake.begin();
    awake.begin();
    awake.end();

    expect(calls).toEqual(['start']);
  });

  it('lets the Mac sleep only after the last transfer has been idle for the linger', () => {
    vi.useFakeTimers();
    const { calls, blocker } = recorder();
    const awake = new KeepAwake({ blocker, lingerMs: 1000 });

    awake.begin();
    awake.end();
    vi.advanceTimersByTime(999);
    expect(calls).toEqual(['start']);

    vi.advanceTimersByTime(1);
    expect(calls).toEqual(['start', 'stop']);
  });

  it('keeps blocking when a new transfer starts during the linger', () => {
    vi.useFakeTimers();
    const { calls, blocker } = recorder();
    const awake = new KeepAwake({ blocker, lingerMs: 1000 });

    awake.begin();
    awake.end();
    vi.advanceTimersByTime(500);
    awake.begin();
    vi.advanceTimersByTime(1000);

    expect(calls).toEqual(['start']);
  });

  it('stops blocking at once when closed', () => {
    const { calls, blocker } = recorder();
    const awake = new KeepAwake({ blocker, lingerMs: 1000 });

    awake.begin();
    awake.close();

    expect(calls).toEqual(['start', 'stop']);
  });
});
