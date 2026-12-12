import type { NegotiationPipe } from './handshake.js';
import type { Sealed } from './seal.js';
import {
  roomToHostSchema,
  roomToPhoneSchema,
  signalUrl,
  type HostToRoom,
  type IceServer,
  type PhoneEnvelope,
  type PhoneToRoom,
  type RoomToHost,
  type RoomToPhone,
} from './signal.js';

export type SocketFactory = (url: string) => WebSocket;

export class HostOfflineError extends Error {
  constructor() {
    super(
      'The Mac is not connected. Open skiff on the Mac and turn on remote connections.',
    );
    this.name = 'HostOfflineError';
  }
}

export class SignalRejectedError extends Error {
  constructor() {
    super('The signaling server did not accept this Mac.');
    this.name = 'SignalRejectedError';
  }
}

const defaultSocket: SocketFactory = (url) => new WebSocket(url);

const textOf = (event: Event): string =>
  event instanceof MessageEvent && typeof event.data === 'string'
    ? event.data
    : '';

const parseWith = <T>(
  schema: { safeParse(value: unknown): { data?: T } },
  event: Event,
): T | undefined => {
  try {
    return schema.safeParse(JSON.parse(textOf(event))).data;
  } catch {
    return undefined;
  }
};

const firstMessage = <T>(
  socket: WebSocket,
  read: (event: Event) => T | undefined,
  fail: () => Error,
): Promise<T> =>
  new Promise((resolve, reject) => {
    const done = new AbortController();
    const settle = (message: T | undefined): void => {
      done.abort();
      if (message === undefined) {
        reject(fail());
      } else {
        resolve(message);
      }
    };
    const options = { signal: done.signal };
    socket.addEventListener(
      'message',
      (event) => {
        settle(read(event));
      },
      options,
    );
    socket.addEventListener(
      'close',
      () => {
        settle(undefined);
      },
      options,
    );
    socket.addEventListener(
      'error',
      () => {
        settle(undefined);
      },
      options,
    );
  });

const socketOpen = (socket: WebSocket): Promise<void> =>
  new Promise((resolve) => {
    socket.addEventListener(
      'open',
      () => {
        resolve();
      },
      { once: true },
    );
  });

export class PhoneSignal implements NegotiationPipe {
  private readonly listeners: ((sealed: Sealed) => void)[] = [];

  private constructor(
    private readonly socket: WebSocket,
    private readonly keyId: string,
    readonly iceServers: IceServer[],
  ) {
    socket.addEventListener('message', (event) => {
      const message = parseWith<RoomToPhone>(roomToPhoneSchema, event);
      if (message?.type === 'from-host') {
        for (const listener of this.listeners) {
          listener(message.envelope.sealed);
        }
      }
    });
  }

  static async connect(options: {
    url: string;
    hostId: string;
    keyId: string;
    createSocket?: SocketFactory;
  }): Promise<PhoneSignal> {
    const socket = (options.createSocket ?? defaultSocket)(
      signalUrl(options.url, options.hostId, 'phone'),
    );
    const first = await firstMessage(
      socket,
      (event) => parseWith<RoomToPhone>(roomToPhoneSchema, event),
      () => new HostOfflineError(),
    );
    if (first.type !== 'ready') {
      socket.close();
      throw new HostOfflineError();
    }
    return new PhoneSignal(socket, options.keyId, first.iceServers);
  }

  send(sealed: Sealed): void {
    const message: PhoneToRoom = {
      type: 'to-host',
      envelope: { keyId: this.keyId, sealed },
    };
    this.socket.send(JSON.stringify(message));
  }

  onSealed(listener: (sealed: Sealed) => void): void {
    this.listeners.push(listener);
  }

  close(): void {
    this.socket.close();
  }
}

export interface HostSignalHandlers {
  onEnvelope(peer: number, envelope: PhoneEnvelope): void;
  onPhoneLeft(peer: number): void;
  onClosed(): void;
}

export class HostSignal {
  private constructor(
    private readonly socket: WebSocket,
    readonly iceServers: IceServer[],
  ) {}

  static async connect(options: {
    url: string;
    hostId: string;
    hostAuth: string;
    handlers: HostSignalHandlers;
    createSocket?: SocketFactory;
  }): Promise<HostSignal> {
    const socket = (options.createSocket ?? defaultSocket)(
      signalUrl(options.url, options.hostId, 'host'),
    );
    const readyMessage = firstMessage(
      socket,
      (event) => parseWith<RoomToHost>(roomToHostSchema, event),
      () => new SignalRejectedError(),
    );
    await Promise.race([socketOpen(socket), readyMessage]);
    const hello: HostToRoom = {
      type: 'host-hello',
      hostAuth: options.hostAuth,
    };
    socket.send(JSON.stringify(hello));
    const ready = await readyMessage;
    if (ready.type !== 'ready') {
      socket.close();
      throw new SignalRejectedError();
    }
    const signal = new HostSignal(socket, ready.iceServers);
    signal.listen(options.handlers);
    return signal;
  }

  sendTo(peer: number, sealed: Sealed): void {
    this.post({ type: 'to-phone', peer, envelope: { sealed } });
  }

  drop(peer: number): void {
    this.post({ type: 'drop-phone', peer });
  }

  close(): void {
    this.socket.close();
  }

  private post(message: HostToRoom): void {
    this.socket.send(JSON.stringify(message));
  }

  private listen(handlers: HostSignalHandlers): void {
    this.socket.addEventListener('message', (event) => {
      const message = parseWith<RoomToHost>(roomToHostSchema, event);
      if (message?.type === 'from-phone') {
        handlers.onEnvelope(message.peer, message.envelope);
      }
      if (message?.type === 'phone-left') {
        handlers.onPhoneLeft(message.peer);
      }
    });
    this.socket.addEventListener('close', () => {
      handlers.onClosed();
    });
  }
}
