import { handoffExpiry, isHandoffExpired } from '../model/access-policy.js';
import type { Device } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface HandOffDeps {
  readonly store: SessionStore;
  readonly devices: DeviceStore;
  readonly secrets: Secrets;
  readonly clock: Clock;
  readonly roster: DeviceRoster;
}

export interface HandOffResult {
  readonly device: Device;
  readonly secret: string | undefined;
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

  redeem(
    token: string,
    existingSecret: string | undefined,
  ): HandOffResult | undefined {
    const handoff = this.deps.store.takeHandoff(token);
    if (!handoff || isHandoffExpired(handoff, this.deps.clock.now())) {
      return undefined;
    }
    const device = this.deps.devices.find(handoff.deviceId);
    if (!device) {
      return undefined;
    }
    const known = this.knownDevice(existingSecret);
    if (known && known.id !== device.id) {
      return this.merge(device, known);
    }
    const secret = this.deps.secrets.generate();
    const moved = { ...device, secretHash: this.deps.secrets.digest(secret) };
    this.deps.devices.save(moved);
    return { device: moved, secret };
  }

  private knownDevice(secret: string | undefined): Device | undefined {
    return secret === undefined || secret === ''
      ? undefined
      : this.deps.devices.findBySecretHash(this.deps.secrets.digest(secret));
  }

  private merge(joined: Device, known: Device): HandOffResult {
    this.deps.devices.remove(joined.id);
    const kept = { ...known, lastSeenAt: this.deps.clock.now() };
    this.deps.devices.save(kept);
    this.deps.roster.announce();
    return { device: kept, secret: undefined };
  }
}
