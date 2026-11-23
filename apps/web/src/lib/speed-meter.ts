interface Sample {
  readonly at: number;
  readonly loaded: number;
}

const DEFAULT_WINDOW_MS = 1500;

export class SpeedMeter {
  private samples: Sample[] = [];

  constructor(private readonly windowMs = DEFAULT_WINDOW_MS) {}

  record(at: number, loaded: number): void {
    this.samples.push({ at, loaded });
    const cutoff = at - this.windowMs;
    while (this.samples.length > 2 && (this.samples[0]?.at ?? at) < cutoff) {
      this.samples.shift();
    }
  }

  bytesPerSecond(): number {
    const first = this.samples.at(0);
    const last = this.samples.at(-1);
    const hasSpan =
      first !== undefined && last !== undefined && last.at > first.at;
    return hasSpan
      ? ((last.loaded - first.loaded) * 1000) / (last.at - first.at)
      : 0;
  }
}
