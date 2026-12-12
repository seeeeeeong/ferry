import { DEFAULT_ICE_SERVERS, SignalRoom } from '@skiff/remote';
import { DurableObject } from 'cloudflare:workers';

import type { Env } from './env.js';
import { SocketWrappers } from './hibernating-socket.js';

const AUTH_KEY = 'hostAuthHash';
const PEER_KEY = 'nextPeer';

export class HostRoom extends DurableObject<Env> {
  private readonly wrappers = new SocketWrappers();

  private readonly room = new SignalRoom({
    sockets: () =>
      this.ctx.getWebSockets().map((socket) => this.wrappers.wrap(socket)),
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
    const socket = this.wrappers.wrap(server);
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
      this.wrappers.wrap(socket),
      typeof message === 'string' ? message : '',
    );
  }

  override async webSocketClose(socket: WebSocket): Promise<void> {
    await this.room.closed(this.wrappers.wrap(socket));
  }

  override async webSocketError(socket: WebSocket): Promise<void> {
    await this.room.closed(this.wrappers.wrap(socket));
  }
}
