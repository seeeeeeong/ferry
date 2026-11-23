import fastifyCookie from '@fastify/cookie';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';

export interface HttpServerOptions {
  readonly webRoot: string | undefined;
  readonly fallbackRoot: string;
}

const MAX_FILES_PER_UPLOAD = 1000;

export const createHttpServer = (
  options: HttpServerOptions,
): FastifyInstance => {
  const app = Fastify({ logger: false, forceCloseConnections: true });
  app.register(fastifyCookie);
  app.register(fastifyMultipart, {
    limits: { fileSize: Number.POSITIVE_INFINITY, files: MAX_FILES_PER_UPLOAD },
  });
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
