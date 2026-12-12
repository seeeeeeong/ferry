import {
  CLOSE_CODES,
  hostToRoomSchema,
  phoneToRoomSchema,
  SIGNAL_LIMITS,
  type HostToRoom,
  type IceServer,
  type PhoneToRoom,
  type RoomToHost,
  type RoomToPhone,
} from './signal.js';

export type SocketTag =
  | { readonly role: 'host'; readonly ready: boolean }
  | { readonly role: 'phone'; readonly peer: number };

export interface RoomSocket {
  readonly tag: SocketTag;
  retag(tag: SocketTag): void;
  send(text: string): void;
  close(code: number, reason: string): void;
}

export interface RoomStore {
  hostAuthHash(): Promise<string | undefined>;
  saveHostAuthHash(hash: string): Promise<void>;
  nextPeer(): Promise<number>;
}

export interface SignalRoomDeps {
  readonly sockets: () => readonly RoomSocket[];
  readonly store: RoomStore;
  readonly iceServers: () => Promise<readonly IceServer[]>;
}

const encoder = new TextEncoder();

const sha256 = async (text: string): Promise<string> =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

const sendTo = (
  socket: RoomSocket,
  message: RoomToHost | RoomToPhone,
): void => {
  socket.send(JSON.stringify(message));
};

const quietly = (action: () => void): boolean => {
  try {
    action();
    return true;
  } catch {
    return false;
  }
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export class SignalRoom {
  constructor(private readonly deps: SignalRoomDeps) {}

  acceptHost(socket: RoomSocket): Promise<void> {
    socket.retag({ role: 'host', ready: false });
    return Promise.resolve();
  }

  async acceptPhone(socket: RoomSocket): Promise<void> {
    if (!this.readyHost()) {
      this.turnAway(socket);
      return;
    }
    if (this.phones().length >= SIGNAL_LIMITS.maxPhones) {
      socket.close(CLOSE_CODES.full, 'Too many phones are connecting.');
      return;
    }
    socket.retag({ role: 'phone', peer: await this.deps.store.nextPeer() });
    sendTo(socket, {
      type: 'ready',
      iceServers: [...(await this.deps.iceServers())],
    });
  }

  async message(socket: RoomSocket, text: string): Promise<void> {
    const parsed =
      text.length > SIGNAL_LIMITS.maxMessageBytes ? undefined : parseJson(text);
    if (socket.tag.role === 'host') {
      await this.fromHostText(socket, parsed);
      return;
    }
    this.fromPhoneText(socket, socket.tag.peer, parsed);
  }

  closed(socket: RoomSocket): Promise<void> {
    if (socket.tag.role === 'host') {
      this.hostLeft(socket, socket.tag.ready);
    } else {
      this.phoneLeft(socket, socket.tag.peer);
    }
    return Promise.resolve();
  }

  private hostLeft(socket: RoomSocket, ready: boolean): void {
    if (!ready) {
      return;
    }
    socket.retag({ role: 'host', ready: false });
    for (const phone of this.phones()) {
      this.turnAway(phone);
    }
  }

  private phoneLeft(socket: RoomSocket, peer: number): void {
    if (peer === 0) {
      return;
    }
    socket.retag({ role: 'phone', peer: 0 });
    const host = this.readyHost();
    if (host) {
      quietly(() => {
        sendTo(host, { type: 'phone-left', peer });
      });
    }
  }

  private async fromHostText(
    socket: RoomSocket,
    parsed: unknown,
  ): Promise<void> {
    const message = hostToRoomSchema.safeParse(parsed);
    if (message.success) {
      await this.fromHost(socket, message.data);
    } else {
      this.refuse(socket);
    }
  }

  private fromPhoneText(
    socket: RoomSocket,
    peer: number,
    parsed: unknown,
  ): void {
    const message = phoneToRoomSchema.safeParse(parsed);
    if (message.success && peer > 0) {
      this.fromPhone(socket, peer, message.data);
    } else {
      this.refuse(socket);
    }
  }

  private async fromHost(
    socket: RoomSocket,
    message: HostToRoom,
  ): Promise<void> {
    if (message.type === 'host-hello') {
      await this.greetHost(socket, message.hostAuth);
      return;
    }
    if (socket.tag.role !== 'host' || !socket.tag.ready) {
      this.refuse(socket);
      return;
    }
    const phone = this.phone(message.peer);
    if (message.type === 'drop-phone') {
      phone?.close(1000, 'The Mac ended the handshake.');
      return;
    }
    if (phone) {
      sendTo(phone, { type: 'from-host', envelope: message.envelope });
    }
  }

  private fromPhone(
    socket: RoomSocket,
    peer: number,
    message: PhoneToRoom,
  ): void {
    const host = this.readyHost();
    if (host) {
      sendTo(host, { type: 'from-phone', peer, envelope: message.envelope });
    } else {
      this.turnAway(socket);
    }
  }

  private async greetHost(socket: RoomSocket, hostAuth: string): Promise<void> {
    const hash = await sha256(hostAuth);
    const known = await this.deps.store.hostAuthHash();
    if (known !== undefined && known !== hash) {
      socket.close(
        CLOSE_CODES.unauthorized,
        'This is not the Mac of this room.',
      );
      return;
    }
    if (known === undefined) {
      await this.deps.store.saveHostAuthHash(hash);
    }
    this.retireHost(socket);
    socket.retag({ role: 'host', ready: true });
    sendTo(socket, {
      type: 'ready',
      iceServers: [...(await this.deps.iceServers())],
    });
  }

  private retireHost(socket: RoomSocket): void {
    const older = this.readyHost();
    if (older && older !== socket) {
      older.retag({ role: 'host', ready: false });
      older.close(CLOSE_CODES.replaced, 'The Mac connected again.');
    }
  }

  private refuse(socket: RoomSocket): void {
    socket.close(CLOSE_CODES.badMessage, 'Unexpected message.');
  }

  private turnAway(socket: RoomSocket): void {
    if (socket.tag.role === 'phone') {
      socket.retag({ role: 'phone', peer: 0 });
    }
    quietly(() => {
      sendTo(socket, { type: 'host-offline' });
    });
    quietly(() => {
      socket.close(CLOSE_CODES.hostOffline, 'The Mac is not connected.');
    });
  }

  private readyHost(): RoomSocket | undefined {
    return this.deps
      .sockets()
      .find((socket) => socket.tag.role === 'host' && socket.tag.ready);
  }

  private phones(): RoomSocket[] {
    return this.deps
      .sockets()
      .filter((socket) => socket.tag.role === 'phone' && socket.tag.peer > 0);
  }

  private phone(peer: number): RoomSocket | undefined {
    return this.phones().find(
      (socket) => socket.tag.role === 'phone' && socket.tag.peer === peer,
    );
  }
}
