const HOST_PATH = /^\/hosts\/([\w-]{22})$/;

export const hostIdOf = (request: Request): string | undefined =>
  request.headers.get('Upgrade') === 'websocket'
    ? HOST_PATH.exec(new URL(request.url).pathname)?.[1]
    : undefined;
