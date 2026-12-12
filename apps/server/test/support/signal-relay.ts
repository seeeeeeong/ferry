import type { AddressInfo } from 'node:net';

import { SignalRoom, type RoomSocket, type SocketTag } from '@skiff/remote';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';

class RelaySocket implements RoomSocket {
  tag: SocketTag = { role: 'phone', peer: 0 };

  constructor(readonly socket: WebSocket) {}

  retag(tag: SocketTag): void {
    this.tag = tag;
  }

  send(text: string): void {
    this.socket.send(text);
  }

  close(code: number, reason: string): void {
    this.socket.close(code, reason);
  }
}

interface Room {
  readonly sockets: Set<RelaySocket>;
  readonly logic: SignalRoom;
}

const textOf = (data: RawData): string => {
  if (Array.isArray(data)) {
    return Buffer.concat(data).toString();
  }
  return data instanceof ArrayBuffer
    ? new TextDecoder().decode(data)
    : data.toString();
};

const newRoom = (): Room => {
  const sockets = new Set<RelaySocket>();
  let hash: string | undefined;
  let peers = 0;
  return {
    sockets,
    logic: new SignalRoom({
      sockets: () => [...sockets],
      store: {
        hostAuthHash: async () => hash,
        saveHostAuthHash: async (next) => {
          hash = next;
        },
        nextPeer: async () => ++peers,
      },
      iceServers: async () => [],
    }),
  };
};

const isReadyHost = (socket: RelaySocket): boolean =>
  socket.tag.role === 'host' && socket.tag.ready;

export const startSignalRelay = async (): Promise<{
  url: string;
  hostReady(hostId: string): boolean;
  close(): Promise<void>;
}> => {
  const rooms = new Map<string, Room>();
  const server = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  server.on('connection', (ws, request) => {
    const url = new URL(request.url ?? '/', 'ws://relay');
    const hostId = url.pathname.split('/')[2] ?? '';
    const room = rooms.get(hostId) ?? newRoom();
    rooms.set(hostId, room);
    const socket = new RelaySocket(ws);
    room.sockets.add(socket);
    ws.on('message', (data) => {
      void room.logic.message(socket, textOf(data));
    });
    ws.on('close', () => {
      room.sockets.delete(socket);
      void room.logic.closed(socket);
    });
    void (url.searchParams.get('role') === 'host'
      ? room.logic.acceptHost(socket)
      : room.logic.acceptPhone(socket));
  });
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `ws://127.0.0.1:${String(port)}`,
    hostReady: (hostId) =>
      [...(rooms.get(hostId)?.sockets ?? [])].some(isReadyHost),
    close: () =>
      new Promise((resolve) => {
        for (const client of server.clients) {
          client.terminate();
        }
        server.close(() => {
          resolve();
        });
      }),
  };
};
