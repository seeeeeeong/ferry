import {
  confirmTag,
  fingerprintOf,
  verifyConfirm,
  type ConfirmInput,
} from './confirm.js';
import { FrameReader } from './frame-reader.js';
import { encodeFrame, FRAME_TYPES, type Frame } from './frames.js';
import type { SessionKeys } from './keys.js';
import {
  otherRole,
  SealedInbox,
  SealedOutbox,
  type Role,
  type Sealed,
} from './seal.js';
import { negotiationSchema, type Negotiation } from './signal.js';
import type { DataChannelLike, Description, PeerLike } from './webrtc.js';

export interface NegotiationPipe {
  send(sealed: Sealed): void;
  onSealed(listener: (sealed: Sealed) => void): void;
}

export interface HandshakeOptions {
  readonly role: Role;
  readonly peer: PeerLike;
  readonly pipe: NegotiationPipe;
  readonly keys: SessionKeys;
  readonly hostId: string;
  readonly timeoutMs?: number;
}

export interface SecureChannel {
  readonly channel: DataChannelLike;
  readonly frames: FrameReader;
  send(frame: Frame): void;
  close(): void;
}

export class HandshakeError extends Error {
  constructor(message: string, options?: { cause: unknown }) {
    super(message, options);
    this.name = 'HandshakeError';
  }
}

export const API_CHANNEL = { label: 'api', id: 0 } as const;
const DEFAULT_TIMEOUT_MS = 20_000;

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new HandshakeError('The connection took too long.'));
    }, ms);
    promise.then(resolve, reject).finally(() => {
      clearTimeout(timer);
    });
  });

const opened = (channel: DataChannelLike): Promise<void> =>
  channel.readyState === 'open'
    ? Promise.resolve()
    : new Promise((resolve) => {
        channel.addEventListener('open', () => {
          resolve();
        });
      });

interface FailureSignal {
  readonly promise: Promise<never>;
  readonly reject: (error: unknown) => void;
}

const ignore = (): undefined => undefined;

const failureSignal = (): FailureSignal => {
  let reject: (error: unknown) => void = ignore;
  const promise = new Promise<never>((_, rejectPromise) => {
    reject = rejectPromise;
  });
  promise.catch(ignore);
  return { promise, reject };
};

class Negotiator {
  private readonly outbox: SealedOutbox;
  private readonly inbox: SealedInbox;
  private receiving: Promise<void> = Promise.resolve();
  private sending: Promise<void> = Promise.resolve();
  private readonly rejectFailure: (error: unknown) => void;
  private heldCandidates: Negotiation[] | undefined = [];
  readonly failure: Promise<never>;

  constructor(private readonly options: HandshakeOptions) {
    this.outbox = new SealedOutbox(options.keys.seal, options.role);
    this.inbox = new SealedInbox(options.keys.seal, otherRole(options.role));
    const signal = failureSignal();
    this.failure = signal.promise;
    this.rejectFailure = signal.reject;
  }

  start(): void {
    this.options.pipe.onSealed((sealed) => {
      this.receiving = this.receiving
        .then(() => this.receive(sealed))
        .catch(this.rejectFailure);
    });
    this.options.peer.onicecandidate = (event) => {
      if (event.candidate) {
        const { candidate, sdpMid, sdpMLineIndex } = event.candidate;
        this.sendCandidate({
          kind: 'candidate',
          candidate,
          sdpMid,
          sdpMLineIndex,
        });
      }
    };
  }

  private sendCandidate(message: Negotiation): void {
    if (this.heldCandidates) {
      this.heldCandidates.push(message);
    } else {
      this.send(message);
    }
  }

  private releaseCandidates(): void {
    const held = this.heldCandidates ?? [];
    this.heldCandidates = undefined;
    for (const message of held) {
      this.send(message);
    }
  }

  async offer(): Promise<void> {
    const offer = await this.options.peer.createOffer();
    await this.options.peer.setLocalDescription(offer);
    this.sendDescription(offer);
  }

  private async receive(sealed: Sealed): Promise<void> {
    const message = negotiationSchema.parse(await this.inbox.open(sealed));
    if (message.kind === 'candidate') {
      await this.options.peer.addIceCandidate(message);
      return;
    }
    await this.options.peer.setRemoteDescription(message);
    if (message.type === 'offer' && this.options.role === 'host') {
      const answer = await this.options.peer.createAnswer();
      await this.options.peer.setLocalDescription(answer);
      this.sendDescription(answer);
    }
  }

  private sendDescription(description: Description): void {
    const type = description.type === 'offer' ? 'offer' : 'answer';
    this.send({ kind: 'description', type, sdp: description.sdp ?? '' });
    this.releaseCandidates();
  }

  private send(message: Negotiation): void {
    this.sending = this.sending
      .then(async () => {
        this.options.pipe.send(await this.outbox.seal(message));
      })
      .catch(this.rejectFailure);
  }
}

const confirmInput = (options: HandshakeOptions): ConfirmInput => {
  const local = fingerprintOf(options.peer.localDescription?.sdp ?? '');
  const remote = fingerprintOf(options.peer.remoteDescription?.sdp ?? '');
  const isHost = options.role === 'host';
  return {
    role: options.role,
    hostId: options.hostId,
    hostFingerprint: isHost ? local : remote,
    phoneFingerprint: isHost ? remote : local,
  };
};

const exchangeConfirm = async (
  secure: SecureChannel,
  options: HandshakeOptions,
): Promise<void> => {
  const mine = confirmInput(options);
  const tag = await confirmTag(options.keys.auth, mine);
  secure.send({ type: FRAME_TYPES.confirm, stream: 0, payload: tag });
  const frame = await secure.frames.next(
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  const theirs = { ...mine, role: otherRole(options.role) };
  const valid =
    frame.type === FRAME_TYPES.confirm &&
    (await verifyConfirm(options.keys.auth, theirs, frame.payload));
  if (!valid) {
    throw new HandshakeError(
      'The other side could not prove it holds the key.',
    );
  }
};

const openSecureChannel = (peer: PeerLike): SecureChannel => {
  const channel = peer.createDataChannel(API_CHANNEL.label, {
    negotiated: true,
    id: API_CHANNEL.id,
    ordered: true,
  });
  channel.binaryType = 'arraybuffer';
  return {
    channel,
    frames: new FrameReader(channel),
    send: (frame) => {
      channel.send(encodeFrame(frame));
    },
    close: () => {
      channel.close();
      peer.close();
    },
  };
};

export const runHandshake = async (
  options: HandshakeOptions,
): Promise<SecureChannel> => {
  const secure = openSecureChannel(options.peer);
  const negotiator = new Negotiator(options);
  negotiator.start();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    if (options.role === 'phone') {
      await negotiator.offer();
    }
    await withTimeout(
      Promise.race([opened(secure.channel), negotiator.failure]),
      timeoutMs,
    );
    await withTimeout(exchangeConfirm(secure, options), timeoutMs);
    return secure;
  } catch (error) {
    secure.close();
    throw error instanceof HandshakeError
      ? error
      : new HandshakeError('The connection could not be secured.', {
          cause: error,
        });
  }
};
