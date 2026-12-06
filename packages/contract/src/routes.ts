export const INVITE_TOKEN_PARAM = 't';
export const HANDOFF_TOKEN_PARAM = 'h';
export const BENCH_SIZE_PARAM = 'bytes';

export const ROUTES = {
  join: '/join',
  access: '/api/access',
  hello: '/api/hello',
  handoff: '/api/handoff',
  ping: '/api/ping',
  uploads: '/api/uploads',
  upload: '/api/uploads/:id',
  outbox: '/api/outbox',
  receiveFolder: '/api/receive-folder',
  download: '/api/outbox/:id/download',
  view: '/api/outbox/:id/view',
  text: '/api/text',
  clipboard: '/api/clipboard',
  events: '/api/events',
  benchSink: '/api/bench/sink',
  benchSource: '/api/bench/source',
} as const;

export const downloadPath = (id: string): string =>
  ROUTES.download.replace(':id', encodeURIComponent(id));

export const viewPath = (id: string): string =>
  ROUTES.view.replace(':id', encodeURIComponent(id));

export const uploadPath = (id: string): string =>
  ROUTES.upload.replace(':id', encodeURIComponent(id));

export const joinPath = (token: string): string =>
  `${ROUTES.join}?${INVITE_TOKEN_PARAM}=${encodeURIComponent(token)}`;

export const benchSourcePath = (bytes: number): string =>
  `${ROUTES.benchSource}?${BENCH_SIZE_PARAM}=${String(bytes)}`;
