import { describe, expect, it } from 'vitest';

import { serverEventSchema } from '../src/events.js';

describe('serverEventSchema', () => {
  it('signals an outbox change without listing the items', () => {
    expect(serverEventSchema.parse({ type: 'outbox-changed' })).toEqual({
      type: 'outbox-changed',
    });
  });

  it('rejects an unknown event type', () => {
    expect(serverEventSchema.safeParse({ type: 'ping' }).success).toBe(false);
  });
});
