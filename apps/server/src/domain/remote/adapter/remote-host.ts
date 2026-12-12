import {
  FRAME_TYPES,
  helloSchema,
  HostSignal,
  jsonFrame,
  readFrameJson,
  runHandshake,
  type PeerFactory,
  type PhoneEnvelope,
  type SecureChannel,
  type SocketFactory,
} from '@skiff/remote';

import type { GreetingKey } from '../model/greeting.js';
import type { RemoteKeyStore } from '../port/remote-key-store.js';
import type { GreetPhone } from '../usecase/greet-phone.js';
import { KeyMatcher } from './key-matcher.js';
import { PeerPipe } from './peer-pipe.js';

export interface RemoteHostDeps {
  readonly signalUrl: string;
  readonly hostId: string;
  readonly hostAuth: string;
  readonly createPeer: PeerFactory;
  readonly keys: RemoteKeyStore;
  readonly currentInviteToken: () => string | undefined;
  readonly greetPhone: GreetPhone;
  readonly onError: (error: unknown) => void;
  readonly createSocket?: SocketFactory;
}

interface Arrival {
  readonly peer: number;
  readonly keyId: string;
  readonly pipe: PeerPipe;
  readonly signal: HostSignal;
}

const HELLO_TIMEOUT_MS = 10_000;
const PING_TIMEOUT_MS = 60_000;
const FINISHED_PEERS_KEPT = 256;
const RETRY_MS = [1000, 2000, 4000, 8000, 15_000, 30_000];

export class RemoteHost {
  private signal: HostSignal | undefined;
  private connecting: WebSocket | undefined;
  private readonly pending = new Map<number, PeerPipe>();
  private readonly finished = new Set<number>();
  private readonly opening = new Set<{ close(): void }>();
  private readonly connected = new Set<SecureChannel>();
  private readonly matcher: KeyMatcher;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private stopped = false;

  constructor(private readonly deps: RemoteHostDeps) {
    this.matcher = new KeyMatcher({
      keys: deps.keys,
      currentInviteToken: deps.currentInviteToken,
    });
  }

  startWithRetry(): Promise<void> {
    return this.start().catch((error: unknown) => {
      if (this.stopped) {
        return;
      }
      this.deps.onError(error);
      this.reconnectLater();
    });
  }

  async start(): Promise<void> {
    const signal = await HostSignal.connect({
      url: this.deps.signalUrl,
      hostId: this.deps.hostId,
      hostAuth: this.deps.hostAuth,
      createSocket: (url) => {
        this.connecting = this.deps.createSocket?.(url) ?? new WebSocket(url);
        return this.connecting;
      },
      handlers: {
        onEnvelope: (peer, envelope) => {
          this.route(peer, envelope);
        },
        onPhoneLeft: (peer) => {
          this.pending.delete(peer);
        },
        onClosed: () => {
          this.pending.clear();
          this.reconnectLater();
        },
      },
    });
    this.connecting = undefined;
    if (this.stopped) {
      signal.close();
      return;
    }
    this.signal = signal;
    this.attempts = 0;
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    this.connecting?.close();
    this.signal?.close();
    for (const peer of this.opening) {
      peer.close();
    }
    for (const secure of this.connected) {
      secure.close();
    }
  }

  connectedCount(): number {
    return this.connected.size;
  }

  private route(peer: number, envelope: PhoneEnvelope): void {
    if (this.finished.has(peer)) {
      return;
    }
    const known = this.pending.get(peer);
    if (known) {
      known.deliver(envelope.sealed);
      return;
    }
    const signal = this.signal;
    if (!signal) {
      return;
    }
    const pipe = new PeerPipe((sealed) => {
      signal.sendTo(peer, sealed);
    });
    this.pending.set(peer, pipe);
    pipe.deliver(envelope.sealed);
    this.welcome({ peer, keyId: envelope.keyId, pipe, signal })
      .catch(this.deps.onError)
      .finally(() => {
        this.pending.delete(peer);
        this.finish(peer);
        signal.drop(peer);
      });
  }

  private finish(peer: number): void {
    this.finished.add(peer);
    const [oldest] = this.finished;
    if (this.finished.size > FINISHED_PEERS_KEPT && oldest !== undefined) {
      this.finished.delete(oldest);
    }
  }

  private async welcome({ peer, keyId, pipe, signal }: Arrival): Promise<void> {
    const match = await this.matcher.match(keyId);
    if (!match || this.pending.get(peer) !== pipe) {
      return;
    }
    const connection = this.deps.createPeer({ iceServers: signal.iceServers });
    this.opening.add(connection);
    try {
      const secure = await runHandshake({
        role: 'host',
        peer: connection,
        pipe,
        keys: match.keys,
        hostId: this.deps.hostId,
      });
      await this.greet(secure, match.key).catch((error: unknown) => {
        secure.close();
        throw error;
      });
    } finally {
      this.opening.delete(connection);
    }
  }

  private async greet(secure: SecureChannel, key: GreetingKey): Promise<void> {
    const frame = await secure.frames.next(HELLO_TIMEOUT_MS);
    const hello =
      frame.type === FRAME_TYPES.hello
        ? helloSchema.safeParse(readFrameJson(frame)).data
        : undefined;
    const greeting = hello
      ? this.deps.greetPhone.execute({
          key,
          userAgent: hello.userAgent,
          deviceSecret: hello.deviceSecret,
        })
      : { accepted: false as const };
    if (!greeting.accepted || this.stopped) {
      secure.close();
      return;
    }
    secure.send(
      jsonFrame(FRAME_TYPES.welcome, {
        ...(greeting.newCredentials
          ? { credentials: greeting.newCredentials }
          : {}),
      }),
    );
    this.keepAlive(secure);
  }

  private keepAlive(secure: SecureChannel): void {
    this.connected.add(secure);
    const loop = async (): Promise<void> => {
      for (;;) {
        const frame = await secure.frames.next(PING_TIMEOUT_MS);
        if (frame.type === FRAME_TYPES.ping) {
          secure.send({
            type: FRAME_TYPES.pong,
            stream: 0,
            payload: frame.payload,
          });
        }
      }
    };
    loop().catch(() => {
      this.connected.delete(secure);
      secure.close();
    });
  }

  private reconnectLater(): void {
    if (this.stopped) {
      return;
    }
    const delay =
      RETRY_MS[Math.min(this.attempts, RETRY_MS.length - 1)] ?? 30_000;
    this.attempts += 1;
    this.retryTimer = setTimeout(() => {
      void this.startWithRetry();
    }, delay);
  }
}
