import type { Measurement } from '../model/measurement.js';

export interface MeasurementLog {
  append(measurement: Measurement): Promise<void>;
}
