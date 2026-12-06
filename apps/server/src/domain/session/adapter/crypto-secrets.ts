import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

import type { Secrets } from '../port/secrets.js';

const SECRET_BYTES = 32;
const ID_BYTES = 9;

export class CryptoSecrets implements Secrets {
  generate(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
  }

  newId(): string {
    return randomBytes(ID_BYTES).toString('base64url');
  }

  digest(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  confirmationCode(): string {
    return String(randomInt(0, 10_000)).padStart(4, '0');
  }

  matches(expected: string, actual: string): boolean {
    const a = Buffer.from(expected);
    const b = Buffer.from(actual);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
