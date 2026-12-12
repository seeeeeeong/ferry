import type { NegotiationPipe, Sealed } from '@skiff/remote';

export class PeerPipe implements NegotiationPipe {
  private listener: ((sealed: Sealed) => void) | undefined;
  private readonly early: Sealed[] = [];

  constructor(private readonly post: (sealed: Sealed) => void) {}

  send(sealed: Sealed): void {
    this.post(sealed);
  }

  onSealed(listener: (sealed: Sealed) => void): void {
    this.listener = listener;
    for (const sealed of this.early.splice(0)) {
      listener(sealed);
    }
  }

  deliver(sealed: Sealed): void {
    if (this.listener) {
      this.listener(sealed);
    } else {
      this.early.push(sealed);
    }
  }
}
