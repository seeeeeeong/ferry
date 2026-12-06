import { describe, expect, it } from 'vitest';

import { hostCommandSchema, hostEventSchema } from '../src/host.js';

describe('hostEventSchema', () => {
  it('accepts a finished download', () => {
    const event = {
      type: 'download-finished',
      id: '1',
      name: 'a.mov',
      size: 10,
      elapsedMs: 5,
    };

    expect(hostEventSchema.parse(event)).toEqual(event);
  });

  it('rejects an invite without an expiry', () => {
    expect(
      hostEventSchema.safeParse({ type: 'invite', url: 'http://x' }).success,
    ).toBe(false);
  });
});

describe('hostCommandSchema', () => {
  it('accepts offer and withdraw', () => {
    expect(hostCommandSchema.parse({ command: 'offer', path: '/a' })).toEqual({
      command: 'offer',
      path: '/a',
    });
    expect(hostCommandSchema.parse({ command: 'withdraw', id: 'x' })).toEqual({
      command: 'withdraw',
      id: 'x',
    });
  });

  it('accepts device commands and trims a new name', () => {
    expect(hostCommandSchema.parse({ command: 'forget', id: 'd1' })).toEqual({
      command: 'forget',
      id: 'd1',
    });
    expect(
      hostCommandSchema.parse({ command: 'rename', id: 'd1', name: ' Pad ' }),
    ).toEqual({ command: 'rename', id: 'd1', name: 'Pad' });
    expect(
      hostCommandSchema.safeParse({ command: 'rename', id: 'd1', name: ' ' })
        .success,
    ).toBe(false);
  });

  it('rejects an empty path', () => {
    expect(
      hostCommandSchema.safeParse({ command: 'offer', path: '' }).success,
    ).toBe(false);
  });
});
