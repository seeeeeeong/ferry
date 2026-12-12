import { describe, expect, it } from 'vitest';

import { fromBase64Url, toBase64Url } from '../src/base64url.js';
import { deriveHostIdentity, deriveSessionKeys } from '../src/keys.js';

const SECRET = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';

describe('base64url', () => {
  it('round-trips bytes without padding', () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);

    expect(toBase64Url(bytes)).toBe(SECRET);
    expect(fromBase64Url(SECRET)).toEqual(bytes);
  });
});

describe('deriveSessionKeys', () => {
  it('derives a stable key id from the secret', async () => {
    const keys = await deriveSessionKeys(SECRET);

    expect(keys.keyId).toBe('ac_z-VYzzHPYQtNPGktncw');
    expect(keys.seal.algorithm.name).toBe('AES-GCM');
    expect(keys.auth.algorithm.name).toBe('HMAC');
  });

  it('gives another secret another key id', async () => {
    const other = await deriveSessionKeys(toBase64Url(new Uint8Array(32)));

    expect(other.keyId).not.toBe('ac_z-VYzzHPYQtNPGktncw');
  });
});

describe('deriveHostIdentity', () => {
  it('derives the public host id and the host proof', async () => {
    expect(await deriveHostIdentity(SECRET)).toEqual({
      hostId: 'wLT0sjpLqxh9n4noz0Epzg',
      hostAuth: 'Zs5_Pl9lwq8W0y2mU0Hk65B87H7x-maixYBiz6wJXKI',
    });
  });
});
