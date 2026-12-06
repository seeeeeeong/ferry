import { isWaiting, MAX_WAITING_REQUESTS } from '../model/access-policy.js';
import { TooManyAccessRequestsError } from '../model/device-errors.js';
import { describeAgent } from '../model/device-policy.js';
import type { AccessRequest, AccessStatus } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';
import type { CheckAccess } from './check-access.js';
import type { DeviceRoster } from './device-roster.js';

export interface RequestAccessDeps {
  readonly store: SessionStore;
  readonly roster: DeviceRoster;
  readonly checkAccess: CheckAccess;
  readonly secrets: Secrets;
  readonly clock: Clock;
}

export interface AccessAttempt {
  readonly secret: string | undefined;
  readonly userAgent: string | undefined;
}

export interface AccessOutcome {
  readonly status: AccessStatus;
  readonly secret?: string;
}

export class RequestAccess {
  constructor(private readonly deps: RequestAccessDeps) {}

  execute(attempt: AccessAttempt): AccessOutcome {
    const current = this.deps.checkAccess.execute(attempt.secret);
    if (current.state === 'approved' || current.state === 'pending') {
      return { status: current };
    }
    const now = this.deps.clock.now();
    const waiting = this.deps.store
      .accessRequests()
      .filter((request) => isWaiting(request, now));
    if (waiting.length >= MAX_WAITING_REQUESTS) {
      throw new TooManyAccessRequestsError();
    }
    const secret = this.deps.secrets.generate();
    const request = this.newRequest(secret, attempt.userAgent, now);
    this.deps.store.saveAccessRequest(request);
    this.deps.roster.announce();
    return { status: { state: 'pending', code: request.code }, secret };
  }

  private newRequest(
    secret: string,
    userAgent: string | undefined,
    now: Date,
  ): AccessRequest {
    const agent = describeAgent(userAgent);
    return {
      id: this.deps.secrets.newId(),
      secretHash: this.deps.secrets.digest(secret),
      name: agent.name,
      kind: agent.kind,
      code: this.deps.secrets.confirmationCode(),
      createdAt: now,
      declined: false,
    };
  }
}
