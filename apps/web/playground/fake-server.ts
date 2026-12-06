export interface FakeRequest {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

export interface FakeReply {
  readonly status?: number;
  readonly json?: unknown;
  readonly text?: string;
  readonly type?: string;
}

export interface FakeRoute {
  readonly method: string;
  readonly matches: (path: string) => boolean;
  readonly reply: (request: FakeRequest) => FakeReply;
}

export const route = (
  method: string,
  path: string,
  reply: (request: FakeRequest) => FakeReply,
): FakeRoute => ({
  method,
  matches: (candidate) => candidate === path,
  reply,
});

export const prefixRoute = (
  method: string,
  prefix: string,
  reply: (request: FakeRequest) => FakeReply,
): FakeRoute => ({
  method,
  matches: (candidate) => candidate.startsWith(prefix),
  reply,
});

const pathOf = (input: RequestInfo | URL): string =>
  new URL(input instanceof Request ? input.url : String(input), location.href)
    .pathname;

const parseBody = (body: BodyInit | null | undefined): unknown => {
  if (typeof body !== 'string') {
    return body;
  }
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
};

const toResponse = (reply: FakeReply): Response => {
  const status = reply.status ?? 200;
  if (reply.json !== undefined) {
    return Response.json(reply.json, { status });
  }
  return new Response(status === 204 ? null : (reply.text ?? ''), {
    status,
    headers: { 'content-type': reply.type ?? 'text/plain' },
  });
};

export const findRoute = (
  routes: readonly FakeRoute[],
  method: string,
  path: string,
): FakeRoute | undefined =>
  routes.find((entry) => entry.method === method && entry.matches(path));

export const installFetch = (routes: readonly FakeRoute[]): void => {
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = pathOf(input);
    const match = findRoute(routes, method, path);
    if (!match) {
      return path.startsWith('/api/')
        ? Promise.resolve(new Response(null, { status: 404 }))
        : original(input, init);
    }
    const reply = match.reply({ method, path, body: parseBody(init?.body) });
    return Promise.resolve(toResponse(reply));
  };
};

export class FakeEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static readonly open = new Set<FakeEventSource>();
  readyState = FakeEventSource.CONNECTING;

  constructor(readonly url: string) {
    super();
    FakeEventSource.open.add(this);
    setTimeout(() => {
      this.readyState = FakeEventSource.OPEN;
      this.dispatchEvent(new Event('open'));
    }, 30);
  }

  static broadcast(data: unknown): void {
    for (const source of FakeEventSource.open) {
      source.dispatchEvent(
        new MessageEvent('message', { data: JSON.stringify(data) }),
      );
    }
  }

  close(): void {
    this.readyState = FakeEventSource.CLOSED;
    FakeEventSource.open.delete(this);
  }
}

export const installEventSource = (): void => {
  Object.assign(window, { EventSource: FakeEventSource });
};

export const readParams = (): URLSearchParams =>
  new URLSearchParams(location.search);

export const applyTheme = (params: URLSearchParams): void => {
  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
};
