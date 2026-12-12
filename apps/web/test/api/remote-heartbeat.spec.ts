import {
  decodeFrame,
  encodeFrame,
  FRAME_TYPES,
  FrameReader,
  type DataChannelLike,
  type Frame,
  type SecureChannel,
} from '@skiff/remote';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';

import { startHeartbeat } from '../../src/api/remote-heartbeat';

class FakeChannel implements DataChannelLike {
  readyState = 'open';
  binaryType = 'arraybuffer';
  readonly sent: Frame[] = [];
  private readonly listeners = new Map<
    string,
    ((event: { readonly data: unknown }) => void)[]
  >();

  send(data: Uint8Array<ArrayBuffer>): void {
    if (this.readyState !== 'open') {
      throw new Error('closed');
    }
    this.sent.push(decodeFrame(data));
  }

  close(): void {
    this.readyState = 'closed';
    this.emit('close', undefined);
  }

  addEventListener(
    type: string,
    listener: (event: { readonly data: unknown }) => void,
  ): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  takeSent(): Frame[] {
    return this.sent.splice(0);
  }

  receive(frame: Frame): void {
    this.emit('message', encodeFrame(frame).buffer);
  }

  private emit(type: string, data: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ data });
    }
  }
}

const secureOver = (channel: FakeChannel): SecureChannel => ({
  channel,
  frames: new FrameReader(channel),
  send: (frame) => {
    channel.send(encodeFrame(frame));
  },
  close: () => {
    channel.close();
  },
});

const pings = (channel: FakeChannel): Frame[] =>
  channel.sent.filter((frame) => frame.type === FRAME_TYPES.ping);

const answerPings = (channel: FakeChannel): void => {
  for (const ping of channel.takeSent()) {
    channel.receive({
      type: FRAME_TYPES.pong,
      stream: 0,
      payload: ping.payload,
    });
  }
};

let channel: FakeChannel;
let onLost: Mock<() => void>;

beforeEach(() => {
  vi.useFakeTimers();
  channel = new FakeChannel();
  onLost = vi.fn<() => void>();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startHeartbeat', () => {
  it('pings the Mac every five seconds', async () => {
    startHeartbeat({ secure: secureOver(channel), onLost });

    await vi.advanceTimersByTimeAsync(5000);
    expect(pings(channel)).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pings(channel)).toHaveLength(2);
  });

  it('stays connected while the Mac answers', async () => {
    startHeartbeat({ secure: secureOver(channel), onLost });

    for (let tick = 0; tick < 10; tick += 1) {
      await vi.advanceTimersByTimeAsync(5000);
      answerPings(channel);
    }

    expect(onLost).not.toHaveBeenCalled();
  });

  it('reports the Mac lost when no pong arrives for fifteen seconds and stops pinging', async () => {
    startHeartbeat({ secure: secureOver(channel), onLost });

    await vi.advanceTimersByTimeAsync(15_000);
    expect(onLost).toHaveBeenCalledTimes(1);
    channel.takeSent();
    await vi.advanceTimersByTimeAsync(20_000);

    expect(pings(channel)).toHaveLength(0);
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it('reports the Mac lost when the channel closes', async () => {
    startHeartbeat({ secure: secureOver(channel), onLost });

    channel.close();
    await vi.advanceTimersByTimeAsync(0);

    expect(onLost).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it('sends nothing and reports nothing after it is stopped', async () => {
    const heartbeat = startHeartbeat({ secure: secureOver(channel), onLost });

    heartbeat.stop();
    await vi.advanceTimersByTimeAsync(30_000);

    expect(pings(channel)).toHaveLength(0);
    expect(onLost).not.toHaveBeenCalled();
  });
});
