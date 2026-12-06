import {
  HANDOFF_TOKEN_PARAM,
  HOST_API_PREFIX,
  INVITE_TOKEN_PARAM,
  ROUTES,
} from '@ferry/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { messagePage } from '../../../common/http/message-page.js';
import { setRequestDevice } from '../../../common/http/request-device.js';
import type { Device } from '../model/session.js';
import type { AuthorizeRequest } from '../usecase/authorize-request.js';
import type { HandOff } from '../usecase/hand-off.js';
import type { RedeemInvite } from '../usecase/redeem-invite.js';

export const SESSION_COOKIE = 'ferry';
export const SESSION_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

const NOT_CONNECTED = 'Scan the QR code shown on your laptop to connect.';
const LINK_EXPIRED =
  'This link has expired. Scan the new QR code shown on your laptop.';
const PUBLIC_API = new Set<string>([ROUTES.access, ROUTES.ping]);

export interface SessionRoutesDeps {
  readonly redeemInvite: RedeemInvite;
  readonly handOff: HandOff;
  readonly authorizeRequest: AuthorizeRequest;
}

const WELCOME_PATH = '/?welcome=1';

interface Joined {
  readonly device: Device;
  readonly secret: string | undefined;
  readonly landing: string;
}

const pathOf = (request: FastifyRequest): string =>
  request.url.split('?')[0] ?? '';

const isGuarded = (path: string): boolean =>
  path.startsWith('/api/') &&
  !path.startsWith(HOST_API_PREFIX) &&
  !PUBLIC_API.has(path);

const queryValue = (
  request: FastifyRequest,
  name: string,
): string | undefined => {
  const value = (request.query as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : undefined;
};

export const setSessionCookie = (
  reply: FastifyReply,
  secret: string,
): FastifyReply =>
  reply.setCookie(SESSION_COOKIE, secret, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

const redeem = (
  deps: SessionRoutesDeps,
  request: FastifyRequest,
): Joined | undefined => {
  const handoff = queryValue(request, HANDOFF_TOKEN_PARAM);
  if (handoff !== undefined) {
    const result = deps.handOff.redeem(
      handoff,
      request.cookies[SESSION_COOKIE],
    );
    return result && { ...result, landing: WELCOME_PATH };
  }
  const token = queryValue(request, INVITE_TOKEN_PARAM);
  const credentials =
    token === undefined
      ? undefined
      : deps.redeemInvite.execute({
          token,
          userAgent: request.headers['user-agent'],
        });
  return credentials && { ...credentials, landing: '/' };
};

export const registerSessionRoutes = (
  app: FastifyInstance,
  deps: SessionRoutesDeps,
): void => {
  app.addHook('onRequest', async (request, reply) => {
    if (!isGuarded(pathOf(request))) {
      return;
    }
    const device = deps.authorizeRequest.execute(
      request.cookies[SESSION_COOKIE],
    );
    if (!device) {
      return reply.code(401).send({ message: NOT_CONNECTED });
    }
    setRequestDevice(request, device.id);
  });

  app.get(ROUTES.join, async (request, reply) => {
    const credentials = redeem(deps, request);
    if (!credentials) {
      return reply
        .code(403)
        .type('text/html')
        .send(messagePage('Link expired', LINK_EXPIRED));
    }
    const withCookie =
      credentials.secret === undefined
        ? reply
        : setSessionCookie(reply, credentials.secret);
    return withCookie.redirect(credentials.landing);
  });
};
