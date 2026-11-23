import type { AccessRequest } from '../model/session.js';
import { isAccessAllowed } from '../model/session-policy.js';
import type { SessionStore } from '../port/session-store.js';

export class AuthorizeRequest {
  constructor(private readonly store: SessionStore) {}

  execute(request: AccessRequest): boolean {
    const grant =
      request.grantId === undefined
        ? undefined
        : this.store.findGrant(request.grantId);
    return isAccessAllowed(request.fromLoopback, grant);
  }
}
