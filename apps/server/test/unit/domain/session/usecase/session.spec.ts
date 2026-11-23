import { describe, expect, it } from 'vitest';

import { MemorySessionStore } from '../../../../../src/domain/session/adapter/memory-session-store.js';
import { AuthorizeRequest } from '../../../../../src/domain/session/usecase/authorize-request.js';
import { OpenSession } from '../../../../../src/domain/session/usecase/open-session.js';
import { RedeemInvite } from '../../../../../src/domain/session/usecase/redeem-invite.js';
import { ManualClock, SequenceSecrets } from '../../../../support/fakes.js';

const TTL_MS = 10 * 60_000;

const setup = () => {
  const store = new MemorySessionStore();
  const secrets = new SequenceSecrets();
  const clock = new ManualClock();
  return {
    clock,
    openSession: new OpenSession({
      store,
      secrets,
      clock,
      inviteTtlMs: TTL_MS,
    }),
    redeemInvite: new RedeemInvite({ store, secrets, clock }),
    authorizeRequest: new AuthorizeRequest(store),
  };
};

describe('OpenSession', () => {
  it('keeps the same invite until it expires', () => {
    const { openSession, clock } = setup();
    const first = openSession.execute();

    clock.advance(TTL_MS - 1);
    expect(openSession.execute()).toBe(first);

    clock.advance(1);
    expect(openSession.execute().token).not.toBe(first.token);
  });
});

describe('RedeemInvite', () => {
  it('grants a device for a valid token', () => {
    const { openSession, redeemInvite } = setup();
    const invite = openSession.execute();

    expect(redeemInvite.execute(invite.token)?.id).toBeDefined();
  });

  it('rejects a wrong or expired token', () => {
    const { openSession, redeemInvite, clock } = setup();
    const invite = openSession.execute();

    expect(redeemInvite.execute('guess')).toBeUndefined();
    clock.advance(TTL_MS);
    expect(redeemInvite.execute(invite.token)).toBeUndefined();
  });
});

describe('AuthorizeRequest', () => {
  it('allows granted devices and loopback only', () => {
    const { openSession, redeemInvite, authorizeRequest } = setup();
    const grant = redeemInvite.execute(openSession.execute().token);

    expect(
      authorizeRequest.execute({ grantId: grant?.id, fromLoopback: false }),
    ).toBe(true);
    expect(
      authorizeRequest.execute({ grantId: 'forged', fromLoopback: false }),
    ).toBe(false);
    expect(
      authorizeRequest.execute({ grantId: undefined, fromLoopback: false }),
    ).toBe(false);
    expect(
      authorizeRequest.execute({ grantId: undefined, fromLoopback: true }),
    ).toBe(true);
  });
});
