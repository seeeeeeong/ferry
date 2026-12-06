import { describe, expect, it } from 'vitest';

import { offersToAsk, stillOffered } from '../../src/lib/offers';

const NOW = Date.parse('2026-12-07T10:00:00.000Z');

const item = (id: string, offeredAt: string) => ({
  id,
  name: `${id}.pdf`,
  size: 1,
  offeredAt,
});

describe('offersToAsk', () => {
  it('asks about files from the last day that the phone has not answered', () => {
    const items = [
      item('new', '2026-12-07T09:59:00.000Z'),
      item('answered', '2026-12-07T09:00:00.000Z'),
      item('old', '2026-12-05T09:00:00.000Z'),
    ];

    expect(
      offersToAsk(items, new Set(['answered']), NOW).map((each) => each.id),
    ).toEqual(['new']);
  });
});

describe('stillOffered', () => {
  it('forgets answers for files the Mac no longer offers', () => {
    const items = [item('a', '2026-12-07T09:00:00.000Z')];

    expect([...stillOffered(new Set(['a', 'gone']), items)]).toEqual(['a']);
  });
});
