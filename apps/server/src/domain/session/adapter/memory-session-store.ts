import type { AccessRequest, Handoff, Invite } from '../model/session.js';
import type { SessionStore } from '../port/session-store.js';

export class MemorySessionStore implements SessionStore {
  private invite: Invite | undefined;
  private readonly requests = new Map<string, AccessRequest>();
  private readonly handoffs = new Map<string, Handoff>();

  currentInvite(): Invite | undefined {
    return this.invite;
  }

  saveInvite(invite: Invite): void {
    this.invite = invite;
  }

  clearInvite(): void {
    this.invite = undefined;
  }

  accessRequests(): readonly AccessRequest[] {
    return [...this.requests.values()];
  }

  saveAccessRequest(request: AccessRequest): void {
    this.requests.set(request.id, request);
  }

  removeAccessRequest(id: string): void {
    this.requests.delete(id);
  }

  saveHandoff(handoff: Handoff): void {
    this.handoffs.set(handoff.token, handoff);
  }

  takeHandoff(token: string): Handoff | undefined {
    const handoff = this.handoffs.get(token);
    this.handoffs.delete(token);
    return handoff;
  }
}
