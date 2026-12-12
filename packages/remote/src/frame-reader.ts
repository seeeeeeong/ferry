import { decodeFrame, type Frame } from './frames.js';
import type { DataChannelLike } from './webrtc.js';

export class ChannelClosedError extends Error {
  constructor(message = 'The channel closed.') {
    super(message);
    this.name = 'ChannelClosedError';
  }
}

interface Waiter {
  resolve(frame: Frame): void;
  reject(error: Error): void;
}

const toBytes = (data: unknown): ArrayBuffer | Uint8Array => {
  if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
    return data;
  }
  throw new ChannelClosedError('The channel sent text instead of a frame.');
};

export class FrameReader {
  private readonly queued: Frame[] = [];
  private readonly waiters: Waiter[] = [];
  private closed = false;

  constructor(private readonly channel: DataChannelLike) {
    channel.addEventListener('message', (event) => {
      this.receive(event.data);
    });
    channel.addEventListener('close', () => {
      this.fail(new ChannelClosedError());
    });
  }

  next(timeoutMs: number): Promise<Frame> {
    const frame = this.queued.shift();
    if (frame) {
      return Promise.resolve(frame);
    }
    if (this.closed) {
      return Promise.reject(new ChannelClosedError());
    }
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      const timer = setTimeout(() => {
        this.forget(waiter);
        reject(new ChannelClosedError('No frame arrived in time.'));
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }

  private forget(waiter: Waiter): void {
    const index = this.waiters.indexOf(waiter);
    if (index !== -1) {
      this.waiters.splice(index, 1);
    }
  }

  private receive(data: unknown): void {
    try {
      const frame = decodeFrame(toBytes(data));
      const waiter = this.waiters.shift();
      if (waiter) {
        waiter.resolve(frame);
      } else {
        this.queued.push(frame);
      }
    } catch (error) {
      this.fail(error instanceof Error ? error : new ChannelClosedError());
      this.channel.close();
    }
  }

  private fail(error: Error): void {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) {
      waiter.reject(error);
    }
  }
}
