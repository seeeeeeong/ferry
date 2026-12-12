import { describe, expect, it } from 'vitest';

import {
  HostOfflineError,
  HostSignal,
  PhoneSignal,
  type HostSignalHandlers,
} from '../src/signal-client.js';

class FakeSocket extends EventTarget {
  readonly sent: unknown[] = [];
  closed = false;

  constructor(readonly url: string) {
    super();
    queueMicrotask(() => this.dispatchEvent(new Event('open')));
  }

  send(text: string): void {
    this.sent.push(JSON.parse(text));
  }

  close(): void {
    this.closed = true;
  }

  receive(message: unknown): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify(message) }),
    );
  }

  drop(): void {
    this.dispatchEvent(new Event('close'));
  }
}

const connectWith = (first: unknown) => {
  let socket: FakeSocket | undefined;
  const signal = PhoneSignal.connect({
    url: 'wss://signal.test',
    hostId: 'host-1',
    keyId: 'key-1',
    createSocket: (url) => {
      socket = new FakeSocket(url);
      queueMicrotask(() => socket?.receive(first));
      return socket as unknown as WebSocket;
    },
  });
  return { signal, socket: () => socket };
};

describe('PhoneSignal', () => {
  it('connects to the host room and wraps sealed messages', async () => {
    const { signal, socket } = connectWith({
      type: 'ready',
      iceServers: [{ urls: 'stun:a' }],
    });
    const phone = await signal;
    phone.send({ seq: 0, iv: 'i', data: 'd' });

    expect(socket()?.url).toBe('wss://signal.test/hosts/host-1?role=phone');
    expect(phone.iceServers).toEqual([{ urls: 'stun:a' }]);
    expect(socket()?.sent).toEqual([
      {
        type: 'to-host',
        envelope: { keyId: 'key-1', sealed: { seq: 0, iv: 'i', data: 'd' } },
      },
    ]);
  });

  it('hands sealed messages from the Mac to the listener', async () => {
    const { signal, socket } = connectWith({ type: 'ready', iceServers: [] });
    const phone = await signal;
    const received: unknown[] = [];
    phone.onSealed((sealed) => received.push(sealed));

    socket()?.receive({
      type: 'from-host',
      envelope: { sealed: { seq: 0, iv: 'i', data: 'd' } },
    });

    expect(received).toEqual([{ seq: 0, iv: 'i', data: 'd' }]);
  });

  it('fails with HostOfflineError when the Mac is not there', async () => {
    const { signal } = connectWith({ type: 'host-offline' });

    await expect(signal).rejects.toBeInstanceOf(HostOfflineError);
  });
});

const recordingHandlers = () => {
  const events: unknown[] = [];
  const handlers: HostSignalHandlers = {
    onEnvelope: (peer, envelope) => events.push({ peer, envelope }),
    onPhoneLeft: (peer) => events.push({ left: peer }),
    onClosed: () => events.push('closed'),
  };
  return { events, handlers };
};

const connectHost = (handlers: HostSignalHandlers) => {
  let socket: FakeSocket | undefined;
  const signal = HostSignal.connect({
    url: 'wss://signal.test/',
    hostId: 'host-1',
    hostAuth: 'auth-1',
    handlers,
    createSocket: (url) => {
      socket = new FakeSocket(url);
      return socket as unknown as WebSocket;
    },
  });
  const opened = () =>
    new Promise<FakeSocket>((resolve) => {
      setTimeout(() => {
        if (socket) {
          resolve(socket);
        }
      }, 0);
    });
  return { signal, opened };
};

describe('HostSignal', () => {
  it('says hello after open and relays messages once ready', async () => {
    const { events, handlers } = recordingHandlers();
    const { signal, opened } = connectHost(handlers);
    const socket = await opened();
    socket.receive({ type: 'ready', iceServers: [{ urls: 'stun:a' }] });
    const host = await signal;

    socket.receive({
      type: 'from-phone',
      peer: 2,
      envelope: { keyId: 'k', sealed: { seq: 0, iv: 'i', data: 'd' } },
    });
    socket.receive({ type: 'phone-left', peer: 2 });
    host.sendTo(3, { seq: 1, iv: 'i', data: 'd' });
    host.drop(3);
    socket.drop();

    expect(socket.url).toBe('wss://signal.test/hosts/host-1?role=host');
    expect(host.iceServers).toEqual([{ urls: 'stun:a' }]);
    expect(socket.sent).toEqual([
      { type: 'host-hello', hostAuth: 'auth-1' },
      {
        type: 'to-phone',
        peer: 3,
        envelope: { sealed: { seq: 1, iv: 'i', data: 'd' } },
      },
      { type: 'drop-phone', peer: 3 },
    ]);
    expect(events).toEqual([
      {
        peer: 2,
        envelope: { keyId: 'k', sealed: { seq: 0, iv: 'i', data: 'd' } },
      },
      { left: 2 },
      'closed',
    ]);
  });

  it('rejects when the socket closes before ready', async () => {
    const { handlers } = recordingHandlers();
    const { signal, opened } = connectHost(handlers);
    const socket = await opened();
    socket.drop();

    await expect(signal).rejects.toThrow();
  });

  it('rejects when the socket errors before ready', async () => {
    const { handlers } = recordingHandlers();
    let socket: FakeSocket | undefined;
    const signal = HostSignal.connect({
      url: 'wss://signal.test',
      hostId: 'host-1',
      hostAuth: 'auth-1',
      handlers,
      createSocket: (url) => {
        const created = new FakeSocket(url);
        socket = created;
        queueMicrotask(() => {
          created.dispatchEvent(new Event('error'));
          created.dispatchEvent(new Event('close'));
        });
        return created as unknown as WebSocket;
      },
    });

    await expect(signal).rejects.toThrow('did not accept');
    expect(socket?.sent).toEqual([{ type: 'host-hello', hostAuth: 'auth-1' }]);
  });
});
