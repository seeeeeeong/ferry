import { describe, expect, it } from 'vitest';

import { toBase64Url } from '../src/base64url.js';
import {
  confirmTag,
  fingerprintOf,
  verifyConfirm,
  type ConfirmInput,
} from '../src/confirm.js';
import { deriveSessionKeys } from '../src/keys.js';

const SDP = [
  'v=0',
  'a=group:BUNDLE 0',
  'a=fingerprint:sha-256 AB:CD:EF:01',
  'a=setup:actpass',
].join('\r\n');

const input: ConfirmInput = {
  role: 'host',
  hostId: 'host-1',
  hostFingerprint: 'sha-256 AA:AA',
  phoneFingerprint: 'sha-256 BB:BB',
};

const authKey = async (fill: number): Promise<CryptoKey> =>
  (await deriveSessionKeys(toBase64Url(new Uint8Array(32).fill(fill)))).auth;

describe('fingerprintOf', () => {
  it('reads the DTLS fingerprint line', () => {
    expect(fingerprintOf(SDP)).toBe('sha-256 AB:CD:EF:01');
  });

  it('fails when the description has none', () => {
    expect(() => fingerprintOf('v=0')).toThrow(/fingerprint/);
  });
});

describe('confirm tags', () => {
  it('verifies a tag computed over the same view of the connection', async () => {
    const auth = await authKey(1);
    const tag = await confirmTag(auth, input);

    expect(await verifyConfirm(auth, input, tag)).toBe(true);
  });

  it('fails when a relay swapped a fingerprint', async () => {
    const auth = await authKey(1);
    const tag = await confirmTag(auth, input);

    expect(
      await verifyConfirm(
        auth,
        { ...input, phoneFingerprint: 'sha-256 CC' },
        tag,
      ),
    ).toBe(false);
  });

  it('fails for the other role or another key', async () => {
    const auth = await authKey(1);
    const tag = await confirmTag(auth, input);

    expect(await verifyConfirm(auth, { ...input, role: 'phone' }, tag)).toBe(
      false,
    );
    expect(await verifyConfirm(await authKey(2), input, tag)).toBe(false);
  });
});
