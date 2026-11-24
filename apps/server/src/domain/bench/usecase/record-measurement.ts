import type { Sample } from '../model/measurement.js';
import type { Clock } from '../port/clock.js';
import type { MeasurementLog } from '../port/measurement-log.js';
import type { MemoryGauge } from '../port/memory-gauge.js';

export interface RecordMeasurementDeps {
  readonly log: MeasurementLog;
  readonly memory: MemoryGauge;
  readonly clock: Clock;
}

export class RecordMeasurement {
  constructor(private readonly deps: RecordMeasurementDeps) {}

  execute(sample: Sample): Promise<void> {
    return this.deps.log.append({
      ...sample,
      recordedAt: this.deps.clock.now(),
      peakRssBytes: this.deps.memory.peakRssBytes(),
    });
  }
}
