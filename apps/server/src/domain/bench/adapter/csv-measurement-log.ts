import { appendFile, mkdir, stat } from 'node:fs/promises';
import { dirname } from 'node:path';

import { megabitsPerSecond, type Measurement } from '../model/measurement.js';
import type { MeasurementLog } from '../port/measurement-log.js';

const HEADER =
  'recordedAt,direction,kind,bytes,elapsedMs,mbps,peakRssMb,label\n';
const MEBIBYTE = 1024 * 1024;

const quoted = (value: string): string => `"${value.replaceAll('"', '""')}"`;

export const csvRow = (measurement: Measurement): string =>
  [
    measurement.recordedAt.toISOString(),
    measurement.direction,
    measurement.kind,
    String(measurement.bytes),
    measurement.elapsedMs.toFixed(1),
    megabitsPerSecond(measurement.bytes, measurement.elapsedMs).toFixed(1),
    (measurement.peakRssBytes / MEBIBYTE).toFixed(1),
    quoted(measurement.label),
  ].join(',') + '\n';

export class CsvMeasurementLog implements MeasurementLog {
  private pending: Promise<void> = Promise.resolve();

  constructor(private readonly path: string) {}

  append(measurement: Measurement): Promise<void> {
    this.pending = this.pending.then(async () => {
      await mkdir(dirname(this.path), { recursive: true });
      const exists = await stat(this.path).then(
        () => true,
        () => false,
      );
      await appendFile(this.path, (exists ? '' : HEADER) + csvRow(measurement));
    });
    return this.pending;
  }
}
