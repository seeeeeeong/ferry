import type { DeviceGrant, Invite } from './session.js';

export const inviteExpiry = (now: Date, ttlMs: number): Date =>
  new Date(now.getTime() + ttlMs);

export const isInviteExpired = (invite: Invite, now: Date): boolean =>
  now.getTime() >= invite.expiresAt.getTime();

export const isAccessAllowed = (grant: DeviceGrant | undefined): boolean =>
  grant !== undefined;
