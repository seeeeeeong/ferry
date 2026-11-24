import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';

export interface HttpServerOptions {
  readonly webRoot: string | undefined;
  readonly fallbackRoot: string;
}

export const createHttpServer = (
  options: HttpServerOptions,
): FastifyInstance => {
  const app = Fastify({ logger: false, forceCloseConnections: true });
  app.register(fastifyCookie);
  app.register(fastifyStatic, {
    root: options.webRoot ?? options.fallbackRoot,
    serve: options.webRoot !== undefined,
  });
  app.setErrorHandler((error, _request, reply) => {
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number(error.statusCode)
        : 500;
    const message = error instanceof Error ? error.message : String(error);
    return reply.code(statusCode >= 400 ? statusCode : 500).send({ message });
  });
  return app;
};
