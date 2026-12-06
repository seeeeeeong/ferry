import { describe, expect, it } from 'vitest';

import { MemoryDeviceStore } from '../../../../../src/domain/session/adapter/memory-device-store.js';
import { MemorySessionStore } from '../../../../../src/domain/session/adapter/memory-session-store.js';
import { DeviceNotFoundError } from '../../../../../src/domain/session/model/device-errors.js';
import type { DeviceView } from '../../../../../src/domain/session/model/session.js';
import { AuthorizeRequest } from '../../../../../src/domain/session/usecase/authorize-request.js';
import { DeviceRoster } from '../../../../../src/domain/session/usecase/device-roster.js';
import { ForgetDevice } from '../../../../../src/domain/session/usecase/forget-device.js';
import { OpenSession } from '../../../../../src/domain/session/usecase/open-session.js';
import { PruneStaleDevices } from '../../../../../src/domain/session/usecase/prune-stale-devices.js';
import { RedeemInvite } from '../../../../../src/domain/session/usecase/redeem-invite.js';
import { RenameDevice } from '../../../../../src/domain/session/usecase/rename-device.js';
import { ManualClock, SequenceSecrets } from '../../../../support/fakes.js';

const TTL_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
const GALAXY =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

const setup = () => {
  const store = new MemorySessionStore();
  const devices = new MemoryDeviceStore();
  const secrets = new SequenceSecrets();
  const clock = new ManualClock();
  const announced: (readonly DeviceView[])[] = [];
  const closed: string[] = [];
  const roster = new DeviceRoster({
    devices,
    store,
    events: { devicesChanged: (list) => announced.push(list) },
    clock,
  });
  const openSession = new OpenSession({
    store,
    secrets,
    clock,
    inviteTtlMs: TTL_MS,
  });
  const redeemInvite = new RedeemInvite({
    store,
    devices,
    roster,
    secrets,
    clock,
  });
  const join = (userAgent = IPHONE) =>
    redeemInvite.execute({ token: openSession.execute().token, userAgent });
  return {
    clock,
    devices,
    roster,
    announced,
    closed,
    openSession,
    redeemInvite,
    join,
    authorize: new AuthorizeRequest({ devices, secrets }),
    forget: new ForgetDevice({
      devices,
      roster,
      connections: { close: (id) => closed.push(id) },
    }),
    rename: new RenameDevice({ devices, roster }),
    prune: new PruneStaleDevices({ devices, clock }),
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
  it('remembers a device named after its browser', () => {
    const { join, announced } = setup();

    const iphone = join(IPHONE);
    const galaxy = join(GALAXY);
    const second = join(IPHONE);

    expect(iphone?.device).toMatchObject({ name: 'iPhone', kind: 'iphone' });
    expect(galaxy?.device).toMatchObject({
      name: 'Android phone',
      kind: 'android-phone',
    });
    expect(second?.device.name).toBe('iPhone 2');
    expect(iphone?.device.secretHash).toBe(`hash(${iphone?.secret ?? ''})`);
    expect(announced.at(-1)).toHaveLength(3);
  });

  it('lets an invite token join only once', () => {
    const { openSession, redeemInvite } = setup();
    const { token } = openSession.execute();

    expect(redeemInvite.execute({ token, userAgent: IPHONE })).toBeDefined();
    expect(redeemInvite.execute({ token, userAgent: IPHONE })).toBeUndefined();
    expect(openSession.execute().token).not.toBe(token);
  });

  it('rejects a wrong or expired token', () => {
    const { openSession, redeemInvite, clock } = setup();
    const invite = openSession.execute();

    expect(
      redeemInvite.execute({ token: 'guess', userAgent: IPHONE }),
    ).toBeUndefined();
    clock.advance(TTL_MS);
    expect(
      redeemInvite.execute({ token: invite.token, userAgent: IPHONE }),
    ).toBeUndefined();
  });
});

describe('AuthorizeRequest', () => {
  it('finds the device behind a cookie secret only', () => {
    const { join, authorize } = setup();
    const credentials = join();

    expect(authorize.execute(credentials?.secret)?.id).toBe(
      credentials?.device.id,
    );
    expect(authorize.execute('forged')).toBeUndefined();
    expect(authorize.execute(undefined)).toBeUndefined();
    expect(authorize.execute('')).toBeUndefined();
  });
});

describe('DeviceRoster', () => {
  it('is online while any event stream of the device is open', () => {
    const { join, roster, announced, clock } = setup();
    const id = join()?.device.id ?? '';
    const before = announced.length;

    roster.connect(id);
    roster.connect(id);
    roster.disconnect(id);
    expect(roster.views()[0]?.state).toBe('online');

    clock.advance(1000);
    roster.disconnect(id);
    expect(roster.views()[0]).toMatchObject({
      state: 'offline',
      lastSeenAt: clock.now(),
    });
    expect(announced.length - before).toBe(2);
  });
});

describe('ForgetDevice and RenameDevice', () => {
  it('forgets a device, closes its connections and revokes its cookie', () => {
    const { join, forget, authorize, closed } = setup();
    const credentials = join();
    const id = credentials?.device.id ?? '';

    forget.execute(id);

    expect(authorize.execute(credentials?.secret)).toBeUndefined();
    expect(closed).toEqual([id]);
    expect(() => {
      forget.execute(id);
    }).toThrow(DeviceNotFoundError);
  });

  it('renames a device', () => {
    const { join, rename, roster } = setup();
    const id = join()?.device.id ?? '';

    rename.execute({ id, name: "Lee's iPhone" });

    expect(roster.views()[0]?.name).toBe("Lee's iPhone");
    expect(() => {
      rename.execute({ id: 'nope', name: 'x' });
    }).toThrow(DeviceNotFoundError);
  });
});

describe('PruneStaleDevices', () => {
  it('drops devices not seen for 90 days', () => {
    const { join, prune, clock, devices } = setup();
    join();

    clock.advance(90 * DAY_MS - 1);
    prune.execute();
    expect(devices.list()).toHaveLength(1);

    clock.advance(1);
    prune.execute();
    expect(devices.list()).toEqual([]);
  });
});
