import type { Invite } from '../model/session.js';
import type { SessionStore } from '../port/session-store.js';

export class MemorySessionStore implements SessionStore {
  private invite: Invite | undefined;

  currentInvite(): Invite | undefined {
    return this.invite;
  }

  saveInvite(invite: Invite): void {
    this.invite = invite;
  }

  clearInvite(): void {
    this.invite = undefined;
  }
}
