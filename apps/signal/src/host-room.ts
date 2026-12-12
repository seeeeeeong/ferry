import {
  DEFAULT_ICE_SERVERS,
  SignalRoom,
  type RoomSocket,
  type SocketTag,
} from '@skiff/remote';
import { DurableObject } from 'cloudflare:workers';

import type { Env } from './env.js';

const AUTH_KEY = 'hostAuthHash';
const PEER_KEY = 'nextPeer';
const UNTAGGED: SocketTag = { role: 'phone', peer: 0 };

class HibernatingSocket implements RoomSocket {
  constructor(private readonly socket: WebSocket) {}

  get tag(): SocketTag {
    return (
      (this.socket.deserializeAttachment() as SocketTag | null) ?? UNTAGGED
    );
  }

  retag(tag: SocketTag): void {
    this.socket.serializeAttachment(tag);
  }

  send(text: string): void {
    this.socket.send(text);
  }

  close(code: number, reason: string): void {
    this.socket.close(code, reason);
  }
}

export class HostRoom extends DurableObject<Env> {
  private readonly room = new SignalRoom({
    sockets: () =>
      this.ctx.getWebSockets().map((socket) => new HibernatingSocket(socket)),
    store: {
      hostAuthHash: () => this.ctx.storage.get<string>(AUTH_KEY),
      saveHostAuthHash: (hash) => this.ctx.storage.put(AUTH_KEY, hash),
      nextPeer: async () => {
        const next = ((await this.ctx.storage.get<number>(PEER_KEY)) ?? 0) + 1;
        await this.ctx.storage.put(PEER_KEY, next);
        return next;
      },
    },
    iceServers: () => Promise.resolve(DEFAULT_ICE_SERVERS),
  });

  override async fetch(request: Request): Promise<Response> {
    const role = new URL(request.url).searchParams.get('role');
    if (role !== 'host' && role !== 'phone') {
      return new Response('Unknown role', { status: 400 });
    }
    const [client, server] = Object.values(new WebSocketPair()) as [
      WebSocket,
      WebSocket,
    ];
    this.ctx.acceptWebSocket(server);
    const socket = new HibernatingSocket(server);
    await (role === 'host'
      ? this.room.acceptHost(socket)
      : this.room.acceptPhone(socket));
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(
    socket: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    await this.room.message(
      new HibernatingSocket(socket),
      typeof message === 'string' ? message : '',
    );
  }

  override async webSocketClose(socket: WebSocket): Promise<void> {
    await this.room.closed(new HibernatingSocket(socket));
  }
}
