import { FRAME_TYPES, jsonFrame, readFrameJson } from './frames.js';
import { welcomeSchema, type Credentials, type Hello } from './greeting.js';
import {
  HandshakeError,
  runHandshake,
  type SecureChannel,
} from './handshake.js';
import { deriveSessionKeys } from './keys.js';
import { PhoneSignal, type SocketFactory } from './signal-client.js';
import type { PeerFactory } from './webrtc.js';

export interface JoinOptions {
  readonly signalUrl: string;
  readonly hostId: string;
  readonly secret: string;
  readonly userAgent: string;
  readonly deviceSecret?: string;
  readonly createPeer: PeerFactory;
  readonly createSocket?: SocketFactory;
  readonly timeoutMs?: number;
}

export interface JoinedHost {
  readonly secure: SecureChannel;
  readonly credentials: Credentials | undefined;
}

const WELCOME_TIMEOUT_MS = 10_000;

const greet = async (
  secure: SecureChannel,
  options: JoinOptions,
): Promise<Credentials | undefined> => {
  const hello: Hello = {
    userAgent: options.userAgent,
    ...(options.deviceSecret === undefined
      ? {}
      : { deviceSecret: options.deviceSecret }),
  };
  secure.send(jsonFrame(FRAME_TYPES.hello, hello));
  const frame = await secure.frames.next(
    options.timeoutMs ?? WELCOME_TIMEOUT_MS,
  );
  if (frame.type !== FRAME_TYPES.welcome) {
    throw new HandshakeError('The Mac did not welcome this phone.');
  }
  return welcomeSchema.parse(readFrameJson(frame)).credentials;
};

export const joinHost = async (options: JoinOptions): Promise<JoinedHost> => {
  const keys = await deriveSessionKeys(options.secret);
  const signal = await PhoneSignal.connect({
    url: options.signalUrl,
    hostId: options.hostId,
    keyId: keys.keyId,
    ...(options.createSocket ? { createSocket: options.createSocket } : {}),
  });
  const peer = options.createPeer({ iceServers: signal.iceServers });
  try {
    const secure = await runHandshake({
      role: 'phone',
      peer,
      pipe: signal,
      keys,
      hostId: options.hostId,
      ...(options.timeoutMs === undefined
        ? {}
        : { timeoutMs: options.timeoutMs }),
    });
    return { secure, credentials: await greet(secure, options) };
  } catch (error) {
    peer.close();
    throw error;
  } finally {
    signal.close();
  }
};
