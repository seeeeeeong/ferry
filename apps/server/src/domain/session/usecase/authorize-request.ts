import type { Device } from '../model/session.js';
import type { DeviceStore } from '../port/device-store.js';
import type { Secrets } from '../port/secrets.js';

export interface AuthorizeRequestDeps {
  readonly devices: DeviceStore;
  readonly secrets: Secrets;
}

export class AuthorizeRequest {
  constructor(private readonly deps: AuthorizeRequestDeps) {}

  execute(secret: string | undefined): Device | undefined {
    return secret === undefined || secret === ''
      ? undefined
      : this.deps.devices.findBySecretHash(this.deps.secrets.digest(secret));
  }
}
