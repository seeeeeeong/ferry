import { isRequestExpired } from '../model/access-policy.js';
import type { Clock } from '../port/clock.js';
import type { SessionStore } from '../port/session-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface ExpireAccessRequestsDeps {
  readonly store: SessionStore;
  readonly roster: DeviceRoster;
  readonly clock: Clock;
}

export class ExpireAccessRequests {
  constructor(private readonly deps: ExpireAccessRequestsDeps) {}

  execute(): void {
    const now = this.deps.clock.now();
    const expired = this.deps.store
      .accessRequests()
      .filter((request) => isRequestExpired(request, now));
    for (const request of expired) {
      this.deps.store.removeAccessRequest(request.id);
    }
    if (expired.some((request) => !request.declined)) {
      this.deps.roster.announce();
    }
  }
}
