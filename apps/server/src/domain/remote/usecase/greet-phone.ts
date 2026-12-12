import type { Secrets } from '../../session/port/secrets.js';
import type { AuthorizeRequest } from '../../session/usecase/authorize-request.js';
import type { RedeemInvite } from '../../session/usecase/redeem-invite.js';
import {
  REJECTED,
  type Greeting,
  type GreetRequest,
} from '../model/greeting.js';
import type { RemoteKeyStore } from '../port/remote-key-store.js';

export interface GreetPhoneDeps {
  readonly redeemInvite: RedeemInvite;
  readonly authorizeRequest: AuthorizeRequest;
  readonly secrets: Secrets;
  readonly keys: RemoteKeyStore;
}

export class GreetPhone {
  constructor(private readonly deps: GreetPhoneDeps) {}

  execute(request: GreetRequest): Greeting {
    return request.key.kind === 'invite'
      ? this.welcomeNew(request.key.token, request.userAgent)
      : this.welcomeBack(request.key.deviceId, request.deviceSecret);
  }

  private welcomeNew(token: string, userAgent: string | undefined): Greeting {
    const credentials = this.deps.redeemInvite.execute({ token, userAgent });
    if (!credentials) {
      return REJECTED;
    }
    const remoteKey = this.deps.secrets.generate();
    const deviceId = credentials.device.id;
    this.deps.keys.save({ deviceId, key: remoteKey });
    return {
      accepted: true,
      deviceId,
      deviceSecret: credentials.secret,
      newCredentials: { remoteKey, deviceSecret: credentials.secret },
    };
  }

  private welcomeBack(
    deviceId: string,
    deviceSecret: string | undefined,
  ): Greeting {
    const device = this.deps.authorizeRequest.execute(deviceSecret);
    if (device?.id !== deviceId || deviceSecret === undefined) {
      return REJECTED;
    }
    return {
      accepted: true,
      deviceId,
      deviceSecret,
      newCredentials: undefined,
    };
  }
}
