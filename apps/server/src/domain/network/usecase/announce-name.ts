import { localAuthority } from '../model/local-name.js';
import type { NameAnnouncer } from '../port/name-announcer.js';

export interface AnnounceNameDeps {
  readonly announcer: NameAnnouncer | undefined;
  readonly port: number;
}

export class AnnounceName {
  private address: string | undefined;

  constructor(private readonly deps: AnnounceNameDeps) {}

  execute(address: string | undefined): void {
    const { announcer } = this.deps;
    if (!announcer || address === this.address) {
      return;
    }
    this.address = address;
    if (address === undefined) {
      announcer.stop();
      return;
    }
    announcer.announce({ address, port: this.deps.port });
  }

  localAuthority(): string | undefined {
    return this.address === undefined
      ? undefined
      : localAuthority(this.deps.port);
  }

  stop(): void {
    this.address = undefined;
    this.deps.announcer?.stop();
  }
}
