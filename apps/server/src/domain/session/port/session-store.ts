import type { DeviceGrant, Invite } from '../model/session.js';

export interface SessionStore {
  currentInvite(): Invite | undefined;
  saveInvite(invite: Invite): void;
  saveGrant(grant: DeviceGrant): void;
  findGrant(id: string): DeviceGrant | undefined;
}
