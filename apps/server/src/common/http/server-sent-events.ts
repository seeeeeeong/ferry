import type { ServerResponse } from 'node:http';

import type { FastifyInstance, FastifyRequest } from 'fastify';

import type { EventStream } from '../events/event-stream.js';

const HEARTBEAT_MS = 25_000;

export interface EventRoute<T> {
  readonly path: string;
  readonly stream: EventStream<T>;
  readonly onOpen?: (request: FastifyRequest, response: ServerResponse) => void;
}

export const registerEventRoute = <T>(
  app: FastifyInstance,
  route: EventRoute<T>,
): void => {
  app.get(route.path, (request, reply) => {
    reply.hijack();
    const response = reply.raw;
    response.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    response.write(': connected\n\n');
    const unsubscribe = route.stream.subscribe((event) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    const heartbeat = setInterval(() => {
      response.write(': ping\n\n');
    }, HEARTBEAT_MS);
    response.once('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
    route.onOpen?.(request, response);
  });
};
