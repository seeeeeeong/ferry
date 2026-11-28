import type { SleepBlocker } from './sleep-blocker.js';

export interface KeepAwakeOptions {
  readonly blocker: SleepBlocker;
  readonly lingerMs: number;
}

export class KeepAwake {
  private active = 0;
  private holding = false;
  private linger: NodeJS.Timeout | undefined;

  constructor(private readonly options: KeepAwakeOptions) {}

  begin(): void {
    this.active += 1;
    clearTimeout(this.linger);
    this.linger = undefined;
    if (!this.holding) {
      this.holding = true;
      this.options.blocker.start();
    }
  }

  end(): void {
    this.active -= 1;
    if (this.active === 0) {
      this.linger = setTimeout(() => {
        this.release();
      }, this.options.lingerMs);
      this.linger.unref();
    }
  }

  close(): void {
    clearTimeout(this.linger);
    this.release();
  }

  private release(): void {
    this.linger = undefined;
    if (this.holding) {
      this.holding = false;
      this.options.blocker.stop();
    }
  }
}
