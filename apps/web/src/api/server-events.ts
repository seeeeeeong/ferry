import { ROUTES, serverEventSchema, type ServerEvent } from '@ferry/contract';

export type ConnectionState = 'connecting' | 'online' | 'offline' | 'expired';

export interface ServerEventHandlers {
  readonly onEvent: (event: ServerEvent) => void;
  readonly onState: (state: ConnectionState) => void;
}

const RECONNECT_DELAY_MS = 3_000;
const UNAUTHORIZED = 401;

const isSessionExpired = async (): Promise<boolean> => {
  const response = await fetch(ROUTES.outbox).catch(() => undefined);
  return response?.status === UNAUTHORIZED;
};

const dispatch = (
  handlers: ServerEventHandlers,
  message: MessageEvent<string>,
): void => {
  const parsed = serverEventSchema.safeParse(JSON.parse(message.data));
  if (parsed.success) {
    handlers.onEvent(parsed.data);
  }
};

export const subscribeServerEvents = (
  handlers: ServerEventHandlers,
): (() => void) => {
  let source: EventSource | undefined;
  let stopped = false;
  const recover = async (): Promise<void> => {
    if (await isSessionExpired()) {
      handlers.onState('expired');
      return;
    }
    setTimeout(connect, RECONNECT_DELAY_MS);
  };
  const connect = (): void => {
    if (stopped) {
      return;
    }
    const current = new EventSource(ROUTES.events);
    source = current;
    current.addEventListener('open', () => {
      handlers.onState('online');
    });
    current.addEventListener('error', () => {
      handlers.onState('offline');
      if (current.readyState === EventSource.CLOSED) {
        void recover();
      }
    });
    current.addEventListener('message', (message: MessageEvent<string>) => {
      dispatch(handlers, message);
    });
  };
  handlers.onState('connecting');
  connect();
  return () => {
    stopped = true;
    source?.close();
  };
};
