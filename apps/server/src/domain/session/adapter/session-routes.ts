import { INVITE_TOKEN_PARAM, ROUTES } from '@localdrop/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { messagePage } from '../../../common/http/message-page.js';
import type { AuthorizeRequest } from '../usecase/authorize-request.js';
import type { RedeemInvite } from '../usecase/redeem-invite.js';

export const SESSION_COOKIE = 'localdrop';

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const NOT_CONNECTED = 'Scan the QR code shown on your laptop to connect.';
const LINK_EXPIRED =
  'This link has expired. Scan the new QR code shown on your laptop.';

export interface SessionRoutesDeps {
  readonly redeemInvite: RedeemInvite;
  readonly authorizeRequest: AuthorizeRequest;
  readonly trustLoopback: boolean;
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

export const registerSessionRoutes = (
  app: FastifyInstance,
  deps: SessionRoutesDeps,
): void => {
  app.addHook('onRequest', async (request, reply) => {
    const path = pathOf(request);
    if (!isGuarded(path)) {
      return;
    }
    const allowed = deps.authorizeRequest.execute({
      grantId: request.cookies[SESSION_COOKIE],
      fromLoopback: deps.trustLoopback && LOOPBACK_ADDRESSES.has(request.ip),
    });
    if (!allowed) {
      return rejectUnauthorized(path, reply);
    }
  });

  app.get(ROUTES.join, async (request, reply) => {
    const token = tokenOf(request);
    const grant =
      token === undefined ? undefined : deps.redeemInvite.execute(token);
    if (!grant) {
      return reply
        .code(403)
        .type('text/html')
        .send(messagePage('Link expired', LINK_EXPIRED));
    }
    return reply
      .setCookie(SESSION_COOKIE, grant.id, {
        path: '/',
        httpOnly: true,
        sameSite: 'strict',
      })
      .redirect('/');
  });
};
