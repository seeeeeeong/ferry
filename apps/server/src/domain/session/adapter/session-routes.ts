import { INVITE_TOKEN_PARAM, ROUTES } from '@ferry/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { messagePage } from '../../../common/http/message-page.js';
import { setRequestDevice } from '../../../common/http/request-device.js';
import type { AuthorizeRequest } from '../usecase/authorize-request.js';
import type { RedeemInvite } from '../usecase/redeem-invite.js';

export const SESSION_COOKIE = 'ferry';
export const SESSION_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

const NOT_CONNECTED = 'Scan the QR code shown on your laptop to connect.';
const LINK_EXPIRED =
  'This link has expired. Scan the new QR code shown on your laptop.';

export interface SessionRoutesDeps {
  readonly redeemInvite: RedeemInvite;
  readonly authorizeRequest: AuthorizeRequest;
}

const pathOf = (request: FastifyRequest): string =>
  request.url.split('?')[0] ?? '';

const isApi = (path: string): boolean => path.startsWith('/api/');

const isGuarded = (path: string): boolean =>
  path === '/' || path === '/index.html' || isApi(path);

const tokenOf = (request: FastifyRequest): string | undefined => {
  const value = (request.query as Record<string, unknown>)[INVITE_TOKEN_PARAM];
  return typeof value === 'string' ? value : undefined;
};

const rejectUnauthorized = (path: string, reply: FastifyReply) =>
  isApi(path)
    ? reply.code(401).send({ message: NOT_CONNECTED })
    : reply
        .code(401)
        .type('text/html')
        .send(messagePage('Not connected', NOT_CONNECTED));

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

export const registerSessionRoutes = (
  app: FastifyInstance,
  deps: SessionRoutesDeps,
): void => {
  app.addHook('onRequest', async (request, reply) => {
    const path = pathOf(request);
    if (!isGuarded(path)) {
      return;
    }
    const device = deps.authorizeRequest.execute(
      request.cookies[SESSION_COOKIE],
    );
    if (!device) {
      return rejectUnauthorized(path, reply);
    }
    setRequestDevice(request, device.id);
  });

  app.get(ROUTES.join, async (request, reply) => {
    const token = tokenOf(request);
    const credentials =
      token === undefined
        ? undefined
        : deps.redeemInvite.execute({
            token,
            userAgent: request.headers['user-agent'],
          });
    if (!credentials) {
      return reply
        .code(403)
        .type('text/html')
        .send(messagePage('Link expired', LINK_EXPIRED));
    }
    return setSessionCookie(reply, credentials.secret).redirect('/');
  });
};
