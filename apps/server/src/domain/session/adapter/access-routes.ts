import {
  HANDOFF_TOKEN_PARAM,
  ROUTES,
  type AccessStateDto,
  type HandoffDto,
  type HelloDto,
} from '@skiff/contract';
import type { FastifyInstance, FastifyReply } from 'fastify';

import { requireDevice } from '../../../common/http/request-device.js';
import { TooManyAccessRequestsError } from '../model/device-errors.js';
import type { AccessStatus } from '../model/session.js';
import type { DeviceStore } from '../port/device-store.js';
import type { CheckAccess } from '../usecase/check-access.js';
import type { HandOff } from '../usecase/hand-off.js';
import type { RequestAccess } from '../usecase/request-access.js';
import { SESSION_COOKIE, setSessionCookie } from './session-routes.js';

export interface AccessRoutesDeps {
  readonly requestAccess: RequestAccess;
  readonly checkAccess: CheckAccess;
  readonly handOff: HandOff;
  readonly devices: DeviceStore;
  readonly macName: string;
  readonly localAuthority: () => string | undefined;
}

const NO_LOCAL_NAME = 'The Mac is not announcing skiff.local.';

const toDto = (status: AccessStatus): AccessStateDto => ({
  state: status.state,
  ...(status.code === undefined ? {} : { code: status.code }),
});

const localUrl = (deps: AccessRoutesDeps): string | undefined => {
  const authority = deps.localAuthority();
  return authority === undefined ? undefined : `http://${authority}`;
};

const registerHello = (app: FastifyInstance, deps: AccessRoutesDeps): void => {
  app.get(ROUTES.hello, (request): Promise<HelloDto> => {
    const url = localUrl(deps);
    return Promise.resolve({
      macName: deps.macName,
      deviceName: deps.devices.find(requireDevice(request))?.name ?? '',
      ...(url === undefined ? {} : { localUrl: url }),
    });
  });

  app.post(ROUTES.handoff, async (request, reply: FastifyReply) => {
    const url = localUrl(deps);
    if (url === undefined) {
      return reply.code(404).send({ message: NO_LOCAL_NAME });
    }
    const token = deps.handOff.issue(requireDevice(request));
    const handoff: HandoffDto = {
      url: `${url}${ROUTES.join}?${HANDOFF_TOKEN_PARAM}=${encodeURIComponent(token)}`,
    };
    return reply.send(handoff);
  });

  app.get(ROUTES.ping, async (_request, reply) =>
    reply.code(204).header('cache-control', 'no-store').send(),
  );
};

export const registerAccessRoutes = (
  app: FastifyInstance,
  deps: AccessRoutesDeps,
): void => {
  app.get(ROUTES.access, (request): Promise<AccessStateDto> =>
    Promise.resolve(
      toDto(deps.checkAccess.execute(request.cookies[SESSION_COOKIE])),
    ),
  );

  app.post(ROUTES.access, async (request, reply) => {
    try {
      const outcome = deps.requestAccess.execute({
        secret: request.cookies[SESSION_COOKIE],
        userAgent: request.headers['user-agent'],
      });
      if (outcome.secret !== undefined) {
        setSessionCookie(reply, outcome.secret);
      }
      return await reply.send(toDto(outcome.status));
    } catch (error) {
      if (error instanceof TooManyAccessRequestsError) {
        return reply.code(429).send({ message: error.message });
      }
      throw error;
    }
  });

  registerHello(app, deps);
};
