import { describe, expect, it } from 'vitest';

import { csvRow } from '../../../../../src/domain/bench/adapter/csv-measurement-log.js';

describe('csvRow', () => {
  it('writes one quoted row with throughput and memory', () => {
    const row = csvRow({
      recordedAt: new Date('2026-11-24T12:00:00.000Z'),
      direction: 'phone-to-mac',
      kind: 'probe',
      bytes: 125_000_000,
      elapsedMs: 1000,
      peakRssBytes: 64 * 1024 * 1024,
      label: 'Mozilla/5.0 "iPhone"',
    });

    expect(row).toBe(
      '2026-11-24T12:00:00.000Z,phone-to-mac,probe,125000000,1000.0,1000.0,64.0,"Mozilla/5.0 ""iPhone"""\n',
    );
  });
});
