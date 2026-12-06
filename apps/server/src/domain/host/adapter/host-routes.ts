import {
  HOST_API_PREFIX,
  hostCommandSchema,
  hostSessionSchema,
  ROUTES,
  STAGING_NAME_HEADER,
  STAGING_TARGET_HEADER,
  type HostCommand,
  type HostEvent,
  type HostState,
} from '@ferry/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import QRCode from 'qrcode';

import type { EventStream } from '../../../common/events/event-stream.js';
import { isLoopbackAddress } from '../../../common/http/loopback.js';
import { registerEventRoute } from '../../../common/http/server-sent-events.js';
import type { HostStateStore } from './host-state-store.js';
import type { StagingFolder } from './staging-folder.js';

export const HOST_COOKIE = 'ferry-host';

export interface HostRoutesDeps {
  readonly token: string;
  readonly matches: (expected: string, actual: string) => boolean;
  readonly state: HostStateStore;
  readonly events: EventStream<HostEvent>;
  readonly run: (command: HostCommand) => Promise<void>;
  readonly staging: StagingFolder;
}

const ONLY_THIS_MAC = 'The host screen opens only on this Mac.';
const OPEN_AGAIN = 'Open ferry again to get a new host link.';
const BAD_COMMAND = 'Send a host command.';
const NO_INVITE = 'There is no invite to show.';
const STAGING_TYPE = 'application/octet-stream';

const pathOf = (request: FastifyRequest): string =>
  request.url.split('?')[0] ?? '';

const isHostPath = (path: string): boolean =>
  path === ROUTES.hostPage || path.startsWith(HOST_API_PREFIX);

const needsCookie = (path: string): boolean =>
  path.startsWith(HOST_API_PREFIX) && path !== ROUTES.hostSession;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const guard = (deps: HostRoutesDeps, request: FastifyRequest) => {
  const path = pathOf(request);
  if (!isHostPath(path)) {
    return undefined;
  }
  if (!isLoopbackAddress(request.socket.remoteAddress)) {
    return ONLY_THIS_MAC;
  }
  const cookie = request.cookies[HOST_COOKIE] ?? '';
  return needsCookie(path) && !deps.matches(deps.token, cookie)
    ? OPEN_AGAIN
    : undefined;
};

const headerText = (
  request: FastifyRequest,
  name: string,
): string | undefined => {
  const value = request.headers[name];
  return typeof value === 'string' && value !== ''
    ? decodeURIComponent(value)
    : undefined;
};

const runCommand = async (
  deps: HostRoutesDeps,
  command: HostCommand,
  reply: FastifyReply,
) => {
  try {
    await deps.run(command);
    return await reply.code(204).send();
  } catch (error) {
    return reply.code(400).send({ message: messageOf(error) });
  }
};

const registerStaging = (app: FastifyInstance, deps: HostRoutesDeps): void => {
  void app.register((scope, _options, ready) => {
    scope.addContentTypeParser(STAGING_TYPE, (_request, payload, done) => {
      done(null, payload);
    });
    scope.post<{ Body: AsyncIterable<Uint8Array> }>(
      ROUTES.hostStaging,
      async (request, reply) => {
        const name = headerText(request, STAGING_NAME_HEADER);
        if (name === undefined) {
          return reply.code(400).send({ message: 'Send the file name.' });
        }
        const path = await deps.staging.write({ name, content: request.body });
        const target = headerText(request, STAGING_TARGET_HEADER);
        return runCommand(
          deps,
          { command: 'offer', path, ...(target ? { target } : {}) },
          reply,
        );
      },
    );
    ready();
  });
};

const registerSession = (app: FastifyInstance, deps: HostRoutesDeps): void => {
  app.post(ROUTES.hostSession, async (request, reply) => {
    const parsed = hostSessionSchema.safeParse(request.body);
    if (!parsed.success || !deps.matches(deps.token, parsed.data.token)) {
      return reply.code(403).send({ message: OPEN_AGAIN });
    }
    return reply
      .setCookie(HOST_COOKIE, deps.token, {
        path: '/',
        httpOnly: true,
        sameSite: 'strict',
      })
      .code(204)
      .send();
  });
};

export const registerHostRoutes = (
  app: FastifyInstance,
  deps: HostRoutesDeps,
): void => {
  app.addHook('onRequest', async (request, reply) => {
    const refusal = guard(deps, request);
    if (refusal !== undefined) {
      return reply.code(403).send({ message: refusal });
    }
  });
  registerSession(app, deps);
  app.get(ROUTES.hostState, (): Promise<HostState> =>
    Promise.resolve(deps.state.current()),
  );
  registerEventRoute(app, { path: ROUTES.hostEvents, stream: deps.events });
  app.post(ROUTES.hostCommands, async (request, reply) => {
    const parsed = hostCommandSchema.safeParse(request.body);
    return parsed.success
      ? runCommand(deps, parsed.data, reply)
      : reply.code(400).send({ message: BAD_COMMAND });
  });
  app.get(ROUTES.hostQr, async (_request, reply) => {
    const { invite } = deps.state.current();
    if (invite.status !== 'ready') {
      return reply.code(404).send({ message: NO_INVITE });
    }
    const svg = await QRCode.toString(invite.url, { type: 'svg', margin: 0 });
    return reply
      .type('image/svg+xml')
      .header('cache-control', 'no-store')
      .send(svg);
  });
  registerStaging(app, deps);
};
