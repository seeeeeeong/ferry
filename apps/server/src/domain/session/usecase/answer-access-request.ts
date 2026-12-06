import { isWaiting } from '../model/access-policy.js';
import { DeviceNotFoundError } from '../model/device-errors.js';
import { uniqueName } from '../model/device-policy.js';
import type { AccessRequest } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';
import type { SessionStore } from '../port/session-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface AnswerAccessRequestDeps {
  readonly store: SessionStore;
  readonly devices: DeviceStore;
  readonly roster: DeviceRoster;
  readonly clock: Clock;
}

export class AnswerAccessRequest {
  constructor(private readonly deps: AnswerAccessRequestDeps) {}

  approve(id: string): void {
    const request = this.waiting(id);
    const now = this.deps.clock.now();
    const taken = this.deps.devices.list().map((device) => device.name);
    this.deps.devices.save({
      id: request.id,
      secretHash: request.secretHash,
      name: uniqueName(request.name, taken),
      kind: request.kind,
      createdAt: now,
      lastSeenAt: now,
    });
    this.deps.store.removeAccessRequest(id);
    this.deps.roster.announce();
  }

  decline(id: string): void {
    const request = this.waiting(id);
    this.deps.store.saveAccessRequest({ ...request, declined: true });
    this.deps.roster.announce();
  }

  private waiting(id: string): AccessRequest {
    const request = this.deps.store
      .accessRequests()
      .find((candidate) => candidate.id === id);
    if (!request || !isWaiting(request, this.deps.clock.now())) {
      throw new DeviceNotFoundError(id);
    }
    return request;
  }
}
