import { isIP } from 'node:net';

import type { FastifyInstance, FastifyRequest } from 'fastify';

const FORBIDDEN = 403;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const NAMED_LOOPBACK = 'localhost';
const UNKNOWN_HOST = 'Open ferry by the address in its QR code.';
const CROSS_ORIGIN = 'Requests from other sites are not allowed.';

const hostnameOf = (host: string): string => {
  const bracketed = /^\[([^\]]+)\]/.exec(host);
  return bracketed?.[1] ?? host.replace(/:\d+$/, '');
};

export const isAllowedHost = (host: string | undefined): boolean => {
  if (host === undefined) {
    return false;
  }
  const hostname = hostnameOf(host).toLowerCase();
  return hostname === NAMED_LOOPBACK || isIP(hostname) !== 0;
};

const hostOfOrigin = (origin: string): string | undefined => {
  try {
    return new URL(origin).host;
  } catch {
    return undefined;
  }
};

export const isSameOrigin = (
  origin: string | undefined,
  host: string | undefined,
): boolean =>
  origin === undefined ||
  (host !== undefined && hostOfOrigin(origin) === host.toLowerCase());

const rejection = (request: FastifyRequest): string | undefined => {
  const { host, origin } = request.headers;
  if (!isAllowedHost(host)) {
    return UNKNOWN_HOST;
  }
  if (!SAFE_METHODS.has(request.method) && !isSameOrigin(origin, host)) {
    return CROSS_ORIGIN;
  }
  return undefined;
};

export const registerRequestGuard = (app: FastifyInstance): void => {
  app.addHook('onRequest', async (request, reply) => {
    const message = rejection(request);
    if (message !== undefined) {
      return reply.code(FORBIDDEN).send({ message });
    }
  });
};
