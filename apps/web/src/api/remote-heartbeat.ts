import { FRAME_TYPES, type SecureChannel } from '@skiff/remote';

export const REMOTE_HEARTBEAT = {
  intervalMs: 5000,
  timeoutMs: 15_000,
} as const;

export interface HeartbeatOptions {
  readonly secure: SecureChannel;
  readonly onLost: () => void;
  readonly intervalMs?: number;
  readonly timeoutMs?: number;
}

export interface Heartbeat {
  stop(): void;
}

const timestamp = (): Uint8Array => {
  const payload = new Uint8Array(8);
  new DataView(payload.buffer).setFloat64(0, Date.now());
  return payload;
};

export const startHeartbeat = (options: HeartbeatOptions): Heartbeat => {
  const { secure } = options;
  const intervalMs = options.intervalMs ?? REMOTE_HEARTBEAT.intervalMs;
  const timeoutMs = options.timeoutMs ?? REMOTE_HEARTBEAT.timeoutMs;
  let lastPong = Date.now();
  let running = true;
  const stop = (): void => {
    running = false;
    clearInterval(timer);
  };
  const lose = (): void => {
    if (running) {
      stop();
      options.onLost();
    }
  };
  const tick = (): void => {
    if (Date.now() - lastPong >= timeoutMs) {
      lose();
      return;
    }
    try {
      secure.send({ type: FRAME_TYPES.ping, stream: 0, payload: timestamp() });
    } catch {
      lose();
    }
  };
  const timer = setInterval(tick, intervalMs);
  const listen = async (): Promise<void> => {
    while (running) {
      const frame = await secure.frames.next(timeoutMs);
      if (frame.type === FRAME_TYPES.pong) {
        lastPong = Date.now();
      }
    }
  };
  secure.channel.addEventListener('close', lose);
  listen().catch(lose);
  return { stop };
};
