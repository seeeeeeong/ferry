import { describe, expect, it } from 'vitest';

import { serverEventSchema } from '../src/events.js';

describe('serverEventSchema', () => {
  it('accepts an outbox change', () => {
    const event = {
      type: 'outbox-changed',
      items: [
        {
          id: '1',
          name: 'a.mov',
          size: 3,
          offeredAt: new Date(0).toISOString(),
        },
      ],
    };

    expect(serverEventSchema.parse(event)).toEqual(event);
  });

  it('rejects an unknown event type', () => {
    expect(serverEventSchema.safeParse({ type: 'ping' }).success).toBe(false);
  });
});
