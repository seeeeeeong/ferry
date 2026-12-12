import type { Role } from './seal.js';

export interface ConfirmInput {
  readonly role: Role;
  readonly hostId: string;
  readonly hostFingerprint: string;
  readonly phoneFingerprint: string;
}

const FINGERPRINT_LINE = /^a=fingerprint:(\S+) (\S+)\s*$/m;
const encoder = new TextEncoder();

export const fingerprintOf = (sdp: string): string => {
  const match = FINGERPRINT_LINE.exec(sdp);
  if (!match?.[1] || !match[2]) {
    throw new Error('The description has no DTLS fingerprint.');
  }
  return `${match[1].toLowerCase()} ${match[2].toUpperCase()}`;
};

const transcript = (input: ConfirmInput): Uint8Array<ArrayBuffer> =>
  encoder.encode(
    [
      'skiff/v1/confirm',
      input.role,
      input.hostId,
      input.hostFingerprint,
      input.phoneFingerprint,
    ].join('\n'),
  );

export const confirmTag = async (
  auth: CryptoKey,
  input: ConfirmInput,
): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await crypto.subtle.sign('HMAC', auth, transcript(input)));

export const verifyConfirm = (
  auth: CryptoKey,
  input: ConfirmInput,
  tag: Uint8Array,
): Promise<boolean> =>
  crypto.subtle.verify('HMAC', auth, new Uint8Array(tag), transcript(input));
