import type { AccessRequest, Handoff, Invite } from '../model/session.js';

export interface SessionStore {
  currentInvite(): Invite | undefined;
  saveInvite(invite: Invite): void;
  clearInvite(): void;
  accessRequests(): readonly AccessRequest[];
  saveAccessRequest(request: AccessRequest): void;
  removeAccessRequest(id: string): void;
  saveHandoff(handoff: Handoff): void;
  takeHandoff(token: string): Handoff | undefined;
}
