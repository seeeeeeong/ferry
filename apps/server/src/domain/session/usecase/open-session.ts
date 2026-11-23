import { inviteExpiry, isInviteExpired } from '../model/session-policy.js';
import type { Invite } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';

export interface OpenSessionDeps {
  readonly store: SessionStore;
  readonly secrets: Secrets;
  readonly clock: Clock;
  readonly inviteTtlMs: number;
}

export class OpenSession {
  constructor(private readonly deps: OpenSessionDeps) {}

  execute(): Invite {
    const now = this.deps.clock.now();
    const current = this.deps.store.currentInvite();
    if (current && !isInviteExpired(current, now)) {
      return current;
    }
    const invite: Invite = {
      token: this.deps.secrets.generate(),
      expiresAt: inviteExpiry(now, this.deps.inviteTtlMs),
    };
    this.deps.store.saveInvite(invite);
    return invite;
  }
}
