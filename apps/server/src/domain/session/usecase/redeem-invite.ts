import { isInviteExpired } from '../model/session-policy.js';
import type { DeviceGrant } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';

export interface RedeemInviteDeps {
  readonly store: SessionStore;
  readonly secrets: Secrets;
  readonly clock: Clock;
}

export class RedeemInvite {
  constructor(private readonly deps: RedeemInviteDeps) {}

  execute(token: string): DeviceGrant | undefined {
    const now = this.deps.clock.now();
    const invite = this.deps.store.currentInvite();
    if (
      !invite ||
      isInviteExpired(invite, now) ||
      !this.deps.secrets.matches(invite.token, token)
    ) {
      return undefined;
    }
    const grant: DeviceGrant = {
      id: this.deps.secrets.generate(),
      issuedAt: now,
    };
    this.deps.store.saveGrant(grant);
    return grant;
  }
}
