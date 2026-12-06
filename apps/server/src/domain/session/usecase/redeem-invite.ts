import { describeAgent, uniqueName } from '../model/device-policy.js';
import { isInviteExpired } from '../model/session-policy.js';
import type {
  Device,
  DeviceCredentials,
  JoinRequest,
} from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceStore } from '../port/device-store.js';
import type { Secrets } from '../port/secrets.js';
import type { SessionStore } from '../port/session-store.js';
import type { DeviceRoster } from './device-roster.js';

export interface RedeemInviteDeps {
  readonly store: SessionStore;
  readonly devices: DeviceStore;
  readonly roster: DeviceRoster;
  readonly secrets: Secrets;
  readonly clock: Clock;
}

export class RedeemInvite {
  constructor(private readonly deps: RedeemInviteDeps) {}

  execute(request: JoinRequest): DeviceCredentials | undefined {
    const now = this.deps.clock.now();
    const invite = this.deps.store.currentInvite();
    if (
      !invite ||
      isInviteExpired(invite, now) ||
      !this.deps.secrets.matches(invite.token, request.token)
    ) {
      return undefined;
    }
    this.deps.store.clearInvite();
    const credentials = this.newDevice(request.userAgent, now);
    this.deps.devices.save(credentials.device);
    this.deps.roster.announce();
    return credentials;
  }

  private newDevice(
    userAgent: string | undefined,
    now: Date,
  ): DeviceCredentials {
    const agent = describeAgent(userAgent);
    const taken = this.deps.devices.list().map((device) => device.name);
    const secret = this.deps.secrets.generate();
    const device: Device = {
      id: this.deps.secrets.newId(),
      secretHash: this.deps.secrets.digest(secret),
      name: uniqueName(agent.name, taken),
      kind: agent.kind,
      createdAt: now,
      lastSeenAt: now,
    };
    return { device, secret };
  }
}
