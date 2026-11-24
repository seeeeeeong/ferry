export type Direction = 'phone-to-mac' | 'mac-to-phone';

export type MeasurementKind = 'probe' | 'file';

export interface Sample {
  readonly direction: Direction;
  readonly kind: MeasurementKind;
  readonly bytes: number;
  readonly elapsedMs: number;
  readonly label: string;
}

export interface Measurement extends Sample {
  readonly recordedAt: Date;
  readonly peakRssBytes: number;
}

const BITS_PER_BYTE = 8;
const MS_PER_SECOND = 1000;
const BITS_PER_MEGABIT = 1_000_000;

export const megabitsPerSecond = (bytes: number, elapsedMs: number): number =>
  elapsedMs > 0
    ? (bytes * BITS_PER_BYTE * MS_PER_SECOND) / elapsedMs / BITS_PER_MEGABIT
    : 0;
