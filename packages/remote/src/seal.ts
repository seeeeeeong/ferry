import { fromBase64Url, toBase64Url } from './base64url.js';

export type Role = 'host' | 'phone';

export interface Sealed {
  readonly seq: number;
  readonly iv: string;
  readonly data: string;
}

export class SealError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SealError';
  }
}

const IV_BYTES = 12;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const otherRole = (role: Role): Role =>
  role === 'host' ? 'phone' : 'host';

const additionalData = (role: Role, seq: number): Uint8Array<ArrayBuffer> =>
  encoder.encode(`skiff/v1/seal:${role}:${String(seq)}`);

export class SealedOutbox {
  private next = 0;

  constructor(
    private readonly key: CryptoKey,
    private readonly role: Role,
  ) {}

  async seal(message: unknown): Promise<Sealed> {
    const seq = this.next;
    this.next += 1;
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const data = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: additionalData(this.role, seq) },
      this.key,
      encoder.encode(JSON.stringify(message)),
    );
    return {
      seq,
      iv: toBase64Url(iv),
      data: toBase64Url(new Uint8Array(data)),
    };
  }
}

export class SealedInbox {
  private expected = 0;

  constructor(
    private readonly key: CryptoKey,
    private readonly from: Role,
  ) {}

  async open(sealed: Sealed): Promise<unknown> {
    if (sealed.seq !== this.expected) {
      throw new SealError('The message is out of order or repeated.');
    }
    const plain = await this.decrypt(sealed);
    this.expected += 1;
    return JSON.parse(decoder.decode(plain));
  }

  private async decrypt(sealed: Sealed): Promise<ArrayBuffer> {
    try {
      return await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: fromBase64Url(sealed.iv),
          additionalData: additionalData(this.from, sealed.seq),
        },
        this.key,
        fromBase64Url(sealed.data),
      );
    } catch {
      throw new SealError('The message was not sealed with this key.');
    }
  }
}
