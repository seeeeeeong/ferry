import { handoffExpiry, isHandoffExpired } from '../model/access-policy.js';
import type { DeviceCredentials } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';

export interface HandOffDeps {
  readonly store: SessionStore;
  readonly devices: DeviceStore;
  readonly secrets: Secrets;
  readonly clock: Clock;
}

export class HandOff {
  constructor(private readonly deps: HandOffDeps) {}

  issue(deviceId: string): string {
    const token = this.deps.secrets.generate();
    this.deps.store.saveHandoff({
      token,
      deviceId,
      expiresAt: handoffExpiry(this.deps.clock.now()),
    });
    return token;
  }

  redeem(token: string): DeviceCredentials | undefined {
    const handoff = this.deps.store.takeHandoff(token);
    if (!handoff || isHandoffExpired(handoff, this.deps.clock.now())) {
      return undefined;
    }
    const device = this.deps.devices.find(handoff.deviceId);
    if (!device) {
      return undefined;
    }
    const secret = this.deps.secrets.generate();
    const moved = { ...device, secretHash: this.deps.secrets.digest(secret) };
    this.deps.devices.save(moved);
    return { device: moved, secret };
  }
}
