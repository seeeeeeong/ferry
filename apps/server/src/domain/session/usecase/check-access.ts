import { isRequestExpired } from '../model/access-policy.js';
import type { AccessStatus } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';

export interface CheckAccessDeps {
  readonly store: SessionStore;
  readonly devices: DeviceStore;
  readonly secrets: Secrets;
  readonly clock: Clock;
}

const NONE: AccessStatus = { state: 'none' };

export class CheckAccess {
  constructor(private readonly deps: CheckAccessDeps) {}

  execute(secret: string | undefined): AccessStatus {
    if (secret === undefined || secret === '') {
      return NONE;
    }
    const hash = this.deps.secrets.digest(secret);
    if (this.deps.devices.findBySecretHash(hash)) {
      return { state: 'approved' };
    }
    const request = this.deps.store
      .accessRequests()
      .find((candidate) => candidate.secretHash === hash);
    if (!request || isRequestExpired(request, this.deps.clock.now())) {
      return NONE;
    }
    return request.declined
      ? { state: 'declined' }
      : { state: 'pending', code: request.code };
  }
}
