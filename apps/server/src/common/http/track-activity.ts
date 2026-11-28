import type { FastifyInstance } from 'fastify';

export interface ActivityRoute {
  readonly method: string;
  readonly url: string;
}

export interface Activity {
  begin(): void;
  end(): void;
}

export const trackActivity = (
  app: FastifyInstance,
  routes: readonly ActivityRoute[],
  activity: Activity,
): void => {
  app.addHook('onRequest', (request, reply, done) => {
    const watched = routes.some(
      (route) =>
        route.method === request.method &&
        route.url === request.routeOptions.url,
    );
    if (watched) {
      activity.begin();
      reply.raw.once('close', () => {
        activity.end();
      });
    }
    done();
  });
};
