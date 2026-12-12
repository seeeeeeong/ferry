import { describe, expect, it } from 'vitest';

import { SignalRoom, type RoomSocket, type SocketTag } from '../src/room.js';
import { CLOSE_CODES } from '../src/signal.js';

class FakeSocket implements RoomSocket {
  readonly sent: unknown[] = [];
  closedWith: number | undefined;
  broken = false;

  constructor(public tag: SocketTag) {}

  retag(tag: SocketTag): void {
    this.tag = tag;
  }

  send(text: string): void {
    if (this.broken) {
      throw new Error('The socket is already closed.');
    }
    this.sent.push(JSON.parse(text));
  }

  close(code: number): void {
    if (this.broken) {
      throw new Error('The socket is already closed.');
    }
    this.closedWith = code;
  }
}

const SEALED = { seq: 0, iv: 'iv', data: 'data' };

const setup = ({ keepClosed = false } = {}) => {
  const sockets: FakeSocket[] = [];
  let hash: string | undefined;
  let peers = 0;
  const room = new SignalRoom({
    sockets: () =>
      keepClosed
        ? sockets
        : sockets.filter((socket) => socket.closedWith === undefined),
    store: {
      hostAuthHash: async () => hash,
      saveHostAuthHash: async (next) => {
        hash = next;
      },
      nextPeer: async () => ++peers,
    },
    iceServers: async () => [{ urls: 'stun:stun.example:3478' }],
  });
  const host = async (auth = 'auth-1') => {
    const socket = new FakeSocket({ role: 'host', ready: false });
    sockets.push(socket);
    await room.acceptHost(socket);
    await room.message(
      socket,
      JSON.stringify({ type: 'host-hello', hostAuth: auth }),
    );
    return socket;
  };
  const phone = async () => {
    const socket = new FakeSocket({ role: 'phone', peer: 0 });
    sockets.push(socket);
    await room.acceptPhone(socket);
    return socket;
  };
  return { room, host, phone };
};

describe('SignalRoom', () => {
  it('turns a phone away while no Mac is ready', async () => {
    const { phone } = setup();
    const socket = await phone();

    expect(socket.sent).toEqual([{ type: 'host-offline' }]);
    expect(socket.closedWith).toBe(CLOSE_CODES.hostOffline);
  });

  it('trusts the first host proof and refuses a different one', async () => {
    const { host } = setup();
    const first = await host('auth-1');
    const impostor = await host('auth-2');

    expect(first.sent).toEqual([
      { type: 'ready', iceServers: [{ urls: 'stun:stun.example:3478' }] },
    ]);
    expect(impostor.closedWith).toBe(CLOSE_CODES.unauthorized);
    expect(first.closedWith).toBeUndefined();
  });

  it('lets the same Mac replace its older connection', async () => {
    const { host } = setup();
    const older = await host();
    const newer = await host();

    expect(older.closedWith).toBe(CLOSE_CODES.replaced);
    expect(newer.tag).toEqual({ role: 'host', ready: true });
  });

  it('keeps phones when the Mac reconnects', async () => {
    const { room, host, phone } = setup();
    const older = await host();
    const socket = await phone();
    await host();
    await room.closed(older);

    expect(socket.closedWith).toBeUndefined();
  });

  it('keeps the Mac and its phones when the Mac says hello twice', async () => {
    const { room, host, phone } = setup();
    const mac = await host();
    const socket = await phone();
    await room.message(
      mac,
      JSON.stringify({ type: 'host-hello', hostAuth: 'auth-1' }),
    );
    await room.message(
      socket,
      JSON.stringify({
        type: 'to-host',
        envelope: { keyId: 'k', sealed: SEALED },
      }),
    );

    expect(mac.closedWith).toBeUndefined();
    expect(socket.closedWith).toBeUndefined();
    expect(mac.sent.at(-1)).toEqual({
      type: 'from-phone',
      peer: 1,
      envelope: { keyId: 'k', sealed: SEALED },
    });
  });

  it('never reports a phone that was never given a peer', async () => {
    const { room, host, phone } = setup();
    const mac = await host();
    for (let index = 0; index < 8; index += 1) {
      await phone();
    }
    const ninth = await phone();
    await room.closed(ninth);

    expect(ninth.closedWith).toBe(CLOSE_CODES.full);
    expect(mac.sent).not.toContainEqual({ type: 'phone-left', peer: 0 });
  });

  it('refuses messages from a phone that has no peer yet', async () => {
    const { room, host } = setup();
    await host();
    const socket = new FakeSocket({ role: 'phone', peer: 0 });
    await room.message(
      socket,
      JSON.stringify({
        type: 'to-host',
        envelope: { keyId: 'k', sealed: SEALED },
      }),
    );

    expect(socket.closedWith).toBe(CLOSE_CODES.badMessage);
  });

  it('relays envelopes both ways and tells the Mac when a phone leaves', async () => {
    const { room, host, phone } = setup();
    const mac = await host();
    const socket = await phone();

    await room.message(
      socket,
      JSON.stringify({
        type: 'to-host',
        envelope: { keyId: 'k', sealed: SEALED },
      }),
    );
    await room.message(
      mac,
      JSON.stringify({
        type: 'to-phone',
        peer: 1,
        envelope: { sealed: SEALED },
      }),
    );
    await room.closed(socket);

    expect(mac.sent.slice(1)).toEqual([
      { type: 'from-phone', peer: 1, envelope: { keyId: 'k', sealed: SEALED } },
      { type: 'phone-left', peer: 1 },
    ]);
    expect(socket.sent.at(-1)).toEqual({
      type: 'from-host',
      envelope: { sealed: SEALED },
    });
  });

  it('closes a socket that sends something it does not understand', async () => {
    const { room, host } = setup();
    const mac = await host();

    await room.message(mac, '{"type":"nonsense"}');

    expect(mac.closedWith).toBe(CLOSE_CODES.badMessage);
  });

  it('holds at most eight phones', async () => {
    const { host, phone } = setup();
    await host();
    for (let index = 0; index < 8; index += 1) {
      await phone();
    }
    const ninth = await phone();

    expect(ninth.closedWith).toBe(CLOSE_CODES.full);
  });

  it('turns each phone away once when the leaving Mac is still listed', async () => {
    const { room, host, phone } = setup({ keepClosed: true });
    const mac = await host();
    const first = await phone();
    const second = await phone();

    await room.closed(mac);
    await room.closed(mac);
    await room.closed(first);

    for (const socket of [first, second]) {
      expect(
        socket.sent.filter(
          (message) => (message as { type: string }).type === 'host-offline',
        ),
      ).toHaveLength(1);
    }
    expect(mac.sent).not.toContainEqual({ type: 'phone-left', peer: 1 });
  });

  it('reports a leaving phone once', async () => {
    const { room, host, phone } = setup({ keepClosed: true });
    const mac = await host();
    const socket = await phone();

    await room.closed(socket);
    await room.closed(socket);

    expect(
      mac.sent.filter(
        (message) => (message as { type: string }).type === 'phone-left',
      ),
    ).toEqual([{ type: 'phone-left', peer: 1 }]);
  });

  it('keeps turning phones away when one of them is already closed', async () => {
    const { room, host, phone } = setup({ keepClosed: true });
    const mac = await host();
    const broken = await phone();
    const healthy = await phone();
    broken.broken = true;

    await expect(room.closed(mac)).resolves.toBeUndefined();

    expect(healthy.sent.at(-1)).toEqual({ type: 'host-offline' });
    expect(healthy.closedWith).toBe(CLOSE_CODES.hostOffline);
  });
});
