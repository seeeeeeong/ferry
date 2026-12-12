import type { SocketTag } from '@skiff/remote';
import { describe, expect, it } from 'vitest';

import {
  SocketWrappers,
  type AttachableSocket,
} from '../src/hibernating-socket.js';

const fakeSocket = () => {
  let attachment: unknown = null;
  const sent: string[] = [];
  const closed: [number, string][] = [];
  const socket: AttachableSocket = {
    serializeAttachment: (value) => {
      attachment = value;
    },
    deserializeAttachment: () => attachment,
    send: (text) => sent.push(text),
    close: (code, reason) => closed.push([code, reason]),
  };
  return { socket, sent, closed };
};

describe('SocketWrappers', () => {
  it('returns the same wrapper for the same socket', () => {
    const wrappers = new SocketWrappers();
    const { socket } = fakeSocket();

    expect(wrappers.wrap(socket)).toBe(wrappers.wrap(socket));
    expect(wrappers.wrap(socket)).not.toBe(wrappers.wrap(fakeSocket().socket));
  });

  it('keeps the tag in the socket attachment', () => {
    const { socket } = fakeSocket();
    const tag: SocketTag = { role: 'host', ready: true };

    new SocketWrappers().wrap(socket).retag(tag);

    expect(new SocketWrappers().wrap(socket).tag).toEqual(tag);
  });

  it('treats an untagged socket as a phone without a peer', () => {
    expect(new SocketWrappers().wrap(fakeSocket().socket).tag).toEqual({
      role: 'phone',
      peer: 0,
    });
  });

  it('passes sends and closes to the socket', () => {
    const { socket, sent, closed } = fakeSocket();
    const wrapped = new SocketWrappers().wrap(socket);

    wrapped.send('hello');
    wrapped.close(4409, 'replaced');

    expect(sent).toEqual(['hello']);
    expect(closed).toEqual([[4409, 'replaced']]);
  });
});
