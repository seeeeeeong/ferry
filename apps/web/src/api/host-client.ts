import {
  hostEventSchema,
  hostStateSchema,
  ROUTES,
  STAGING_NAME_HEADER,
  STAGING_TARGET_HEADER,
  type HostCommand,
  type HostEvent,
  type HostState,
} from '@skiff/contract';

import { readJson } from './http-client';

export type HostConnection = 'connecting' | 'online' | 'offline' | 'closed';

export interface HostEventHandlers {
  readonly onEvent: (event: HostEvent) => void;
  readonly onState: (state: HostConnection) => void;
}

const RECONNECT_DELAY_MS = 3000;
const GIVE_UP_AFTER_MS = 30_000;

export const signIn = async (token: string): Promise<void> => {
  const response = await fetch(ROUTES.hostSession, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (!response.ok) {
    await readJson(response);
  }
};

export const fetchHostState = async (): Promise<HostState> =>
  hostStateSchema.parse(await readJson(await fetch(ROUTES.hostState)));

export const sendHostCommand = async (command: HostCommand): Promise<void> => {
  const response = await fetch(ROUTES.hostCommands, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    await readJson(response);
  }
};

export const stageFile = async (
  file: File,
  target: string | undefined,
): Promise<void> => {
  const response = await fetch(ROUTES.hostStaging, {
    method: 'POST',
    headers: {
      'content-type': 'application/octet-stream',
      [STAGING_NAME_HEADER]: encodeURIComponent(file.name),
      ...(target === undefined ? {} : { [STAGING_TARGET_HEADER]: target }),
    },
    body: file,
  });
  if (!response.ok) {
    await readJson(response);
  }
};

const dispatch = (
  handlers: HostEventHandlers,
  message: MessageEvent<string>,
): void => {
  const parsed = hostEventSchema.safeParse(JSON.parse(message.data));
  if (parsed.success) {
    handlers.onEvent(parsed.data);
  }
};

export const subscribeHostEvents = (handlers: HostEventHandlers): void => {
  let lostAt: number | undefined;
  const connect = (): void => {
    const source = new EventSource(ROUTES.hostEvents);
    source.addEventListener('open', () => {
      lostAt = undefined;
      handlers.onState('online');
    });
    source.addEventListener('error', () => {
      lostAt ??= Date.now();
      source.close();
      if (Date.now() - lostAt > GIVE_UP_AFTER_MS) {
        handlers.onState('closed');
        return;
      }
      handlers.onState('offline');
      setTimeout(connect, RECONNECT_DELAY_MS);
    });
    source.addEventListener('message', (message: MessageEvent<string>) => {
      dispatch(handlers, message);
    });
  };
  handlers.onState('connecting');
  connect();
};
