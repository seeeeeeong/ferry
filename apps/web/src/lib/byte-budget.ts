interface Waiter {
  readonly bytes: number;
  readonly grant: () => void;
}

export class ByteBudget {
  private used = 0;
  private readonly waiters: Waiter[] = [];

  constructor(private readonly capacity: number) {}

  acquire(bytes: number): Promise<void> {
    return new Promise((resolve) => {
      this.waiters.push({ bytes, grant: resolve });
      this.drain();
    });
  }

  release(bytes: number): void {
    this.used -= bytes;
    this.drain();
  }

  private drain(): void {
    for (
      let next = this.waiters[0];
      next && this.fits(next.bytes);
      next = this.waiters[0]
    ) {
      this.waiters.shift();
      this.used += next.bytes;
      next.grant();
    }
  }

  private fits(bytes: number): boolean {
    return this.used === 0 || this.used + bytes <= this.capacity;
  }
}
