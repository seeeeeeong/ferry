export const INVITE_TOKEN_PARAM = 't';
export const HANDOFF_TOKEN_PARAM = 'h';
export const HOST_API_PREFIX = '/api/host/';
export const HOST_TOKEN_FRAGMENT = 't';
export const STAGING_NAME_HEADER = 'x-file-name';
export const STAGING_TARGET_HEADER = 'x-target';
export const BENCH_SIZE_PARAM = 'bytes';

export const ROUTES = {
  join: '/join',
  access: '/api/access',
  hello: '/api/hello',
  handoff: '/api/handoff',
  ping: '/api/ping',
  hostPage: '/host.html',
  hostSession: '/api/host/session',
  hostState: '/api/host/state',
  hostEvents: '/api/host/events',
  hostCommands: '/api/host/commands',
  hostStaging: '/api/host/staging',
  hostQr: '/api/host/qr.svg',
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
