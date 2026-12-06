import type { AccessRequest, Handoff } from './session.js';

const ACCESS_REQUEST_TTL_MS = 2 * 60 * 1000;
const HANDOFF_TTL_MS = 60 * 1000;

export const MAX_WAITING_REQUESTS = 3;

export const isRequestExpired = (request: AccessRequest, now: Date): boolean =>
  now.getTime() - request.createdAt.getTime() >= ACCESS_REQUEST_TTL_MS;

export const isWaiting = (request: AccessRequest, now: Date): boolean =>
  !request.declined && !isRequestExpired(request, now);

export const handoffExpiry = (now: Date): Date =>
  new Date(now.getTime() + HANDOFF_TTL_MS);

export const isHandoffExpired = (handoff: Handoff, now: Date): boolean =>
  now.getTime() >= handoff.expiresAt.getTime();
