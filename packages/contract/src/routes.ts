export const INVITE_TOKEN_PARAM = 't';

export const ROUTES = {
  join: '/join',
  files: '/api/files',
  outbox: '/api/outbox',
  receiveFolder: '/api/receive-folder',
  download: '/api/outbox/:id/download',
  text: '/api/text',
  clipboard: '/api/clipboard',
  events: '/api/events',
} as const;

export const downloadPath = (id: string): string =>
  ROUTES.download.replace(':id', encodeURIComponent(id));

export const joinPath = (token: string): string =>
  `${ROUTES.join}?${INVITE_TOKEN_PARAM}=${encodeURIComponent(token)}`;
