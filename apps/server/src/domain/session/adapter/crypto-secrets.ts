import { randomBytes, timingSafeEqual } from 'node:crypto';

import type { Secrets } from '../port/secrets.js';

const SECRET_BYTES = 32;

export class CryptoSecrets implements Secrets {
  generate(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
  }

  matches(expected: string, actual: string): boolean {
    const a = Buffer.from(expected);
    const b = Buffer.from(actual);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
