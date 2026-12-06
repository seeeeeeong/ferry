import { describe, expect, it } from 'vitest';

import { MemoryDeviceStore } from '../../../../../src/domain/session/adapter/memory-device-store.js';
import { MemorySessionStore } from '../../../../../src/domain/session/adapter/memory-session-store.js';
import {
  DeviceNotFoundError,
  TooManyAccessRequestsError,
} from '../../../../../src/domain/session/model/device-errors.js';
import type { DeviceView } from '../../../../../src/domain/session/model/session.js';
import { AnswerAccessRequest } from '../../../../../src/domain/session/usecase/answer-access-request.js';
import { AuthorizeRequest } from '../../../../../src/domain/session/usecase/authorize-request.js';
import { CheckAccess } from '../../../../../src/domain/session/usecase/check-access.js';
import { DeviceRoster } from '../../../../../src/domain/session/usecase/device-roster.js';
import { ExpireAccessRequests } from '../../../../../src/domain/session/usecase/expire-access-requests.js';
import { HandOff } from '../../../../../src/domain/session/usecase/hand-off.js';
import { RequestAccess } from '../../../../../src/domain/session/usecase/request-access.js';
import { ManualClock, SequenceSecrets } from '../../../../support/fakes.js';

const TABLET =
  'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

const setup = () => {
  const store = new MemorySessionStore();
  const devices = new MemoryDeviceStore();
  const secrets = new SequenceSecrets();
  const clock = new ManualClock();
  const announced: (readonly DeviceView[])[] = [];
  const roster = new DeviceRoster({
    devices,
    store,
    events: { devicesChanged: (list) => announced.push(list) },
    clock,
  });
  const checkAccess = new CheckAccess({ store, devices, secrets, clock });
  const requestAccess = new RequestAccess({
    store,
    roster,
    checkAccess,
    secrets,
    clock,
  });
  const ask = (secret?: string) =>
    requestAccess.execute({ secret, userAgent: TABLET });
  return {
    clock,
    devices,
    roster,
    announced,
    ask,
    checkAccess,
    answer: new AnswerAccessRequest({ store, devices, roster, clock }),
    expire: new ExpireAccessRequests({ store, roster, clock }),
    handOff: new HandOff({ store, devices, secrets, clock, roster }),
    authorize: new AuthorizeRequest({ devices, secrets }),
  };
};

describe('RequestAccess and AnswerAccessRequest', () => {
  it('waits with a code until the Mac approves, then lets the cookie in', () => {
    const { ask, answer, checkAccess, authorize, roster } = setup();

    const first = ask();
    const again = ask(first.secret);
    const pending = roster.views()[0];

    expect(first.status).toEqual({ state: 'pending', code: '4821' });
    expect(again).toEqual({ status: { state: 'pending', code: '4821' } });
    expect(pending).toMatchObject({
      name: 'Android tablet',
      state: 'pending',
      code: '4821',
    });
    expect(authorize.execute(first.secret)).toBeUndefined();

    answer.approve(pending?.id ?? '');

    expect(checkAccess.execute(first.secret)).toEqual({ state: 'approved' });
    expect(authorize.execute(first.secret)?.name).toBe('Android tablet');
    expect(roster.views()[0]?.state).toBe('offline');
  });

  it('tells a declined device so and hides it from the host', () => {
    const { ask, answer, checkAccess, roster } = setup();
    const { secret } = ask();

    answer.decline(roster.views()[0]?.id ?? '');

    expect(checkAccess.execute(secret)).toEqual({ state: 'declined' });
    expect(roster.views()).toEqual([]);
    expect(() => {
      answer.approve('device-1');
    }).toThrow(DeviceNotFoundError);
  });

  it('keeps at most three devices waiting', () => {
    const { ask } = setup();
    ask();
    ask();
    ask();

    expect(() => ask()).toThrow(TooManyAccessRequestsError);
  });

  it('drops requests after two minutes', () => {
    const { ask, expire, clock, checkAccess, roster, announced } = setup();
    const { secret } = ask();

    clock.advance(2 * 60_000);
    const before = announced.length;
    expire.execute();

    expect(checkAccess.execute(secret)).toEqual({ state: 'none' });
    expect(roster.views()).toEqual([]);
    expect(announced).toHaveLength(before + 1);
  });
});

describe('HandOff', () => {
  it('folds a phone that joined again into the device it already was', () => {
    const { ask, answer, roster, handOff, authorize, devices } = setup();
    const approveWaiting = (): string => {
      const id = roster.views().find((view) => view.state === 'pending')?.id;
      answer.approve(id ?? '');
      return id ?? '';
    };
    const first = ask();
    approveWaiting();
    ask();
    const againId = approveWaiting();
    const knownId = authorize.execute(first.secret)?.id;

    const result = handOff.redeem(handOff.issue(againId), first.secret);

    expect(result).toMatchObject({
      device: { id: knownId },
      secret: undefined,
    });
    expect(devices.list().map((device) => device.id)).toEqual([knownId]);
  });

  it('moves a device to a new cookie once, within a minute', () => {
    const { ask, answer, roster, handOff, authorize, clock } = setup();
    const { secret } = ask();
    const id = roster.views()[0]?.id ?? '';
    answer.approve(id);

    const token = handOff.issue(id);
    const moved = handOff.redeem(token, undefined);

    expect(moved?.device.id).toBe(id);
    expect(authorize.execute(moved?.secret)?.id).toBe(id);
    expect(authorize.execute(secret)).toBeUndefined();
    expect(handOff.redeem(token, undefined)).toBeUndefined();

    const late = handOff.issue(id);
    clock.advance(60_000);
    expect(handOff.redeem(late, undefined)).toBeUndefined();
  });
});
