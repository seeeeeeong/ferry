import { fromBase64Url, toBase64Url } from './base64url.js';

export const KEY_LABELS = {
  keyId: 'skiff/v1/key-id',
  seal: 'skiff/v1/sig',
  auth: 'skiff/v1/auth',
  hostId: 'skiff/v1/host-id',
  hostAuth: 'skiff/v1/host-auth',
} as const;

export interface SessionKeys {
  readonly keyId: string;
  readonly seal: CryptoKey;
  readonly auth: CryptoKey;
}

export interface HostIdentity {
  readonly hostId: string;
  readonly hostAuth: string;
}

const KEY_BITS = 256;
const ID_BYTES = 16;
const encoder = new TextEncoder();

const derive = async (
  secret: Uint8Array<ArrayBuffer>,
  label: string,
): Promise<Uint8Array<ArrayBuffer>> => {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(),
      info: encoder.encode(label),
    },
    base,
    KEY_BITS,
  );
  return new Uint8Array(bits);
};

export const deriveSessionKeys = async (
  secret: string,
): Promise<SessionKeys> => {
  const raw = fromBase64Url(secret);
  const [id, seal, auth] = await Promise.all([
    derive(raw, KEY_LABELS.keyId),
    derive(raw, KEY_LABELS.seal),
    derive(raw, KEY_LABELS.auth),
  ]);
  return {
    keyId: toBase64Url(id.slice(0, ID_BYTES)),
    seal: await crypto.subtle.importKey('raw', seal, 'AES-GCM', false, [
      'encrypt',
      'decrypt',
    ]),
    auth: await crypto.subtle.importKey(
      'raw',
      auth,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify'],
    ),
  };
};

export const deriveHostIdentity = async (
  hostSecret: string,
): Promise<HostIdentity> => {
  const raw = fromBase64Url(hostSecret);
  const [id, auth] = await Promise.all([
    derive(raw, KEY_LABELS.hostId),
    derive(raw, KEY_LABELS.hostAuth),
  ]);
  return {
    hostId: toBase64Url(id.slice(0, ID_BYTES)),
    hostAuth: toBase64Url(auth),
  };
};
