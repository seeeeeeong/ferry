import type { DeviceGrant, Invite } from '../model/session.js';
import type { SessionStore } from '../port/session-store.js';

export class MemorySessionStore implements SessionStore {
  private invite: Invite | undefined;
  private readonly grants = new Map<string, DeviceGrant>();

  currentInvite(): Invite | undefined {
    return this.invite;
  }

  saveInvite(invite: Invite): void {
    this.invite = invite;
  }

  saveGrant(grant: DeviceGrant): void {
    this.grants.set(grant.id, grant);
  }

  findGrant(id: string): DeviceGrant | undefined {
    return this.grants.get(id);
  }
}
