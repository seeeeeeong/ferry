import type { RoomSocket, SocketTag } from '@skiff/remote';

export interface AttachableSocket {
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
  send(text: string): void;
  close(code: number, reason: string): void;
}

const UNTAGGED: SocketTag = { role: 'phone', peer: 0 };

class HibernatingSocket implements RoomSocket {
  constructor(private readonly socket: AttachableSocket) {}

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

export class SocketWrappers {
  private readonly wrappers = new WeakMap<AttachableSocket, RoomSocket>();

  wrap(socket: AttachableSocket): RoomSocket {
    const known = this.wrappers.get(socket);
    if (known) {
      return known;
    }
    const wrapper = new HibernatingSocket(socket);
    this.wrappers.set(socket, wrapper);
    return wrapper;
  }
}
