import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { hostCommandSchema, hostEventSchema } from '../src/host.js';

const fixtureLines = (name: string): unknown[] =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line): unknown => JSON.parse(line));

describe('host protocol fixtures shared with the Swift app', () => {
  it('holds one valid line for every host event type', () => {
    const events = fixtureLines('host-events.jsonl').map((line) =>
      hostEventSchema.parse(line),
    );
    const declared = hostEventSchema.options.map(
      (option) => option.shape.type.value,
    );

    expect(new Set(events.map((event) => event.type))).toEqual(
      new Set(declared),
    );
  });

  it('holds one valid line for every host command', () => {
    const commands = fixtureLines('host-commands.jsonl').map((line) =>
      hostCommandSchema.parse(line),
    );
    const declared = hostCommandSchema.options.map(
      (option) => option.shape.command.value,
    );

    expect(new Set(commands.map((command) => command.command))).toEqual(
      new Set(declared),
    );
  });
});
