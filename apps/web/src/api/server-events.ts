import {
  ROUTES,
  serverEventSchema,
  type ServerEvent,
} from '@localdrop/contract';

export type ConnectionState = 'connecting' | 'online' | 'offline';

export interface ServerEventHandlers {
  readonly onEvent: (event: ServerEvent) => void;
  readonly onState: (state: ConnectionState) => void;
}

export const subscribeServerEvents = (
  handlers: ServerEventHandlers,
): (() => void) => {
  handlers.onState('connecting');
  const source = new EventSource(ROUTES.events);
  source.addEventListener('open', () => {
    handlers.onState('online');
  });
  source.addEventListener('error', () => {
    handlers.onState('offline');
  });
  source.addEventListener('message', (message: MessageEvent<string>) => {
    const parsed = serverEventSchema.safeParse(JSON.parse(message.data));
    if (parsed.success) {
      handlers.onEvent(parsed.data);
    }
  });
  return () => {
    source.close();
  };
};
