import type { Invite } from '../model/session.js';

export interface SessionStore {
  currentInvite(): Invite | undefined;
  saveInvite(invite: Invite): void;
  clearInvite(): void;
}
