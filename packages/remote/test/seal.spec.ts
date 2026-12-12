import { describe, expect, it } from 'vitest';

import { toBase64Url } from '../src/base64url.js';
import { deriveSessionKeys } from '../src/keys.js';
import { SealedInbox, SealedOutbox, SealError } from '../src/seal.js';

const secretOf = (fill: number): string =>
  toBase64Url(new Uint8Array(32).fill(fill));

describe('sealing', () => {
  it('opens what the other role sealed, in order', async () => {
    const { seal } = await deriveSessionKeys(secretOf(1));
    const outbox = new SealedOutbox(seal, 'phone');
    const inbox = new SealedInbox(seal, 'phone');

    const first = await outbox.seal({ kind: 'a' });
    const second = await outbox.seal({ kind: 'b' });

    expect(await inbox.open(first)).toEqual({ kind: 'a' });
    expect(await inbox.open(second)).toEqual({ kind: 'b' });
  });

  it('refuses a message sealed with another key', async () => {
    const mine = await deriveSessionKeys(secretOf(1));
    const theirs = await deriveSessionKeys(secretOf(2));
    const sealed = await new SealedOutbox(theirs.seal, 'phone').seal({});

    await expect(
      new SealedInbox(mine.seal, 'phone').open(sealed),
    ).rejects.toBeInstanceOf(SealError);
  });

  it('refuses a replayed or skipped message', async () => {
    const { seal } = await deriveSessionKeys(secretOf(1));
    const outbox = new SealedOutbox(seal, 'host');
    const inbox = new SealedInbox(seal, 'host');
    const first = await outbox.seal({ n: 1 });
    await inbox.open(first);

    await expect(inbox.open(first)).rejects.toBeInstanceOf(SealError);
  });

  it('refuses a message reflected back to the role that sealed it', async () => {
    const { seal } = await deriveSessionKeys(secretOf(1));
    const sealed = await new SealedOutbox(seal, 'host').seal({});

    await expect(
      new SealedInbox(seal, 'phone').open(sealed),
    ).rejects.toBeInstanceOf(SealError);
  });
});
