import type { NegotiationPipe } from '../../src/handshake.js';
import type { Sealed } from '../../src/seal.js';

const endpoint = (deliver: (sealed: Sealed) => void) => {
  const listeners: ((sealed: Sealed) => void)[] = [];
  const pipe: NegotiationPipe = {
    send: (sealed) => {
      queueMicrotask(() => {
        deliver(structuredClone(sealed));
      });
    },
    onSealed: (listener) => {
      listeners.push(listener);
    },
  };
  return {
    pipe,
    receive: (sealed: Sealed) => {
      for (const listener of listeners) {
        listener(sealed);
      }
    },
  };
};

export const memoryPipes = (): readonly [NegotiationPipe, NegotiationPipe] => {
  const phone = endpoint((sealed) => {
    host.receive(sealed);
  });
  const host = endpoint((sealed) => {
    phone.receive(sealed);
  });
  return [phone.pipe, host.pipe];
};
