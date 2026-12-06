import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  hostStateSchema,
  initialHostState,
  RECENT_LIMIT,
  reduceHostState,
  type HostState,
} from '../src/host-state.js';
import { hostEventSchema, type HostEvent } from '../src/host.js';

const AT = '2026-12-06T10:00:00.000Z';

const fold = (events: readonly HostEvent[]): HostState =>
  events.reduce(
    (state, event) => reduceHostState(state, event, AT),
    initialHostState,
  );

const fixtureEvents = (): HostEvent[] =>
  readFileSync(
    new URL('../fixtures/host-events.jsonl', import.meta.url),
    'utf8',
  )
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => hostEventSchema.parse(JSON.parse(line)));

describe('reduceHostState', () => {
  it('folds every host event into a valid state', () => {
    const state = fold(fixtureEvents());

    expect(hostStateSchema.parse(state)).toEqual(state);
    expect(state).toMatchObject({
      port: 5317,
      invite: { status: 'unavailable' },
      devices: [{ id: 'd1' }, { id: 'd2', state: 'pending' }],
      outbox: [{ id: 'a1', target: 'd1' }],
      uploads: [],
    });
    expect(state.recent.map((entry) => entry.kind)).toEqual([
      'error',
      'image',
      'text',
      'sent',
      'received',
    ]);
  });

  it('tracks uploads until they end', () => {
    const progress = (receivedBytes: number): HostEvent => ({
      type: 'upload-progress',
      id: 'u1',
      name: 'a.mov',
      receivedBytes,
      totalBytes: 10,
      deviceId: 'd1',
    });

    const halfway = fold([progress(0), progress(5)]);
    const ended = reduceHostState(
      halfway,
      { type: 'upload-ended', id: 'u1' },
      AT,
    );

    expect(halfway.uploads).toEqual([
      {
        id: 'u1',
        name: 'a.mov',
        receivedBytes: 5,
        totalBytes: 10,
        deviceId: 'd1',
      },
    ]);
    expect(ended.uploads).toEqual([]);
  });

  it('keeps uploads in the order they started', () => {
    const progress = (id: string, receivedBytes: number): HostEvent => ({
      type: 'upload-progress',
      id,
      name: `${id}.mov`,
      receivedBytes,
      totalBytes: 10,
    });

    const state = fold([progress('a', 0), progress('b', 0), progress('a', 5)]);

    expect(state.uploads.map((upload) => upload.id)).toEqual(['a', 'b']);
  });

  it('keeps only the most recent entries, newest first', () => {
    const texts = Array.from(
      { length: RECENT_LIMIT + 5 },
      (_, length): HostEvent => ({ type: 'text-received', length }),
    );

    const state = fold(texts);

    expect(state.recent).toHaveLength(RECENT_LIMIT);
    expect(state.recent[0]).toMatchObject({ kind: 'text', length: 24 });
  });
});
