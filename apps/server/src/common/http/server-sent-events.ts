import type { FastifyInstance } from 'fastify';

import type { EventStream } from '../events/event-stream.js';

const HEARTBEAT_MS = 25_000;

export const registerEventRoute = <T>(
  app: FastifyInstance,
  path: string,
  stream: EventStream<T>,
): void => {
  app.get(path, (request, reply) => {
    reply.hijack();
    const response = reply.raw;
    response.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    response.write(': connected\n\n');
    const unsubscribe = stream.subscribe((event) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    const heartbeat = setInterval(() => {
      response.write(': ping\n\n');
    }, HEARTBEAT_MS);
    request.raw.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });
};
