import { deriveSessionKeys } from '@skiff/remote';
import { describe, expect, it, vi } from 'vitest';

import { MemoryRemoteKeyStore } from '../../../../../src/domain/remote/adapter/memory-remote-key-store.js';
import { RemoteHost } from '../../../../../src/domain/remote/adapter/remote-host.js';
import type { GreetPhone } from '../../../../../src/domain/remote/usecase/greet-phone.js';

const TOKEN = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';
const SEALED = { seq: 0, iv: 'iv', data: 'data' };

class FakeSignalSocket extends EventTarget {
  readonly sent: { type: string; peer?: number }[] = [];

  constructor() {
    super();
    setTimeout(() => {
      this.dispatchEvent(new Event('open'));
    }, 0);
  }

  send(text: string): void {
    const message = JSON.parse(text) as { type: string; peer?: number };
    this.sent.push(message);
    if (message.type === 'host-hello') {
      this.receive({ type: 'ready', iceServers: [] });
    }
  }

  close(): void {
    this.dispatchEvent(new Event('close'));
  }

  receive(message: unknown): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify(message) }),
    );
  }

  drops(): number {
    return this.sent.filter((message) => message.type === 'drop-phone').length;
  }
}

const setup = () => {
  const socket = new FakeSignalSocket();
  const createPeer = vi.fn(() => {
    throw new Error('No peer in this test.');
  });
  const onError = vi.fn();
  const host = new RemoteHost({
    signalUrl: 'wss://signal.test',
    hostId: 'host-id',
    hostAuth: 'host-auth',
    createPeer,
    keys: new MemoryRemoteKeyStore(TOKEN),
    currentInviteToken: () => TOKEN,
    greetPhone: {} as unknown as GreetPhone,
    onError,
    createSocket: () => socket as unknown as WebSocket,
  });
  return { socket, createPeer, onError, host };
};

const settle = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 20));

describe('RemoteHost', () => {
  it('ignores envelopes that arrive for a phone whose handshake already ended', async () => {
    const { socket, createPeer, onError, host } = setup();
    await host.start();
    const { keyId } = await deriveSessionKeys(TOKEN);

    socket.receive({
      type: 'from-phone',
      peer: 1,
      envelope: { keyId: 'unknown', sealed: SEALED },
    });
    await vi.waitFor(() => {
      expect(socket.drops()).toBe(1);
    });
    socket.receive({
      type: 'from-phone',
      peer: 1,
      envelope: { keyId, sealed: SEALED },
    });
    await settle();

    expect(createPeer).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(socket.drops()).toBe(1);
    host.stop();
  });
});
