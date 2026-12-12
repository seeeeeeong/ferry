import { describe, expect, it } from 'vitest';

import { MemoryRemoteKeyStore } from '../../../../../src/domain/remote/adapter/memory-remote-key-store.js';
import { GreetPhone } from '../../../../../src/domain/remote/usecase/greet-phone.js';
import { PruneRemoteKeys } from '../../../../../src/domain/remote/usecase/prune-remote-keys.js';
import { MemoryDeviceStore } from '../../../../../src/domain/session/adapter/memory-device-store.js';
import { MemorySessionStore } from '../../../../../src/domain/session/adapter/memory-session-store.js';
import { AuthorizeRequest } from '../../../../../src/domain/session/usecase/authorize-request.js';
import { DeviceRoster } from '../../../../../src/domain/session/usecase/device-roster.js';
import { OpenSession } from '../../../../../src/domain/session/usecase/open-session.js';
import { RedeemInvite } from '../../../../../src/domain/session/usecase/redeem-invite.js';
import { ManualClock, SequenceSecrets } from '../../../../support/fakes.js';

const GALAXY =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

const setup = () => {
  const store = new MemorySessionStore();
  const devices = new MemoryDeviceStore();
  const secrets = new SequenceSecrets();
  const clock = new ManualClock();
  const keys = new MemoryRemoteKeyStore('host-secret');
  const roster = new DeviceRoster({
    devices,
    store,
    events: { devicesChanged: () => undefined },
    clock,
  });
  const openSession = new OpenSession({
    store,
    secrets,
    clock,
    inviteTtlMs: 60_000,
  });
  const greet = new GreetPhone({
    redeemInvite: new RedeemInvite({ store, devices, roster, secrets, clock }),
    authorizeRequest: new AuthorizeRequest({ devices, secrets }),
    secrets,
    keys,
  });
  return { openSession, greet, keys, devices };
};

describe('GreetPhone', () => {
  it('registers a phone that proved the invite and gives it a remote key', () => {
    const { openSession, greet, keys, devices } = setup();
    const { token } = openSession.execute();

    const greeting = greet.execute({
      key: { kind: 'invite', token },
      userAgent: GALAXY,
      deviceSecret: undefined,
    });

    expect(greeting).toEqual({
      accepted: true,
      deviceId: 'device-1',
      deviceSecret: 'secret-2',
      newCredentials: { remoteKey: 'secret-3', deviceSecret: 'secret-2' },
    });
    expect(keys.deviceKeys()).toEqual([
      { deviceId: 'device-1', key: 'secret-3' },
    ]);
    expect(devices.list().map((device) => device.name)).toEqual([
      'Android phone',
    ]);
  });

  it('refuses an invite that was already used', () => {
    const { openSession, greet } = setup();
    const { token } = openSession.execute();
    const request = {
      key: { kind: 'invite', token } as const,
      userAgent: GALAXY,
      deviceSecret: undefined,
    };
    greet.execute(request);

    expect(greet.execute(request)).toEqual({ accepted: false });
  });

  it('welcomes back a remembered phone only with its own device secret', () => {
    const { openSession, greet } = setup();
    const first = greet.execute({
      key: { kind: 'invite', token: openSession.execute().token },
      userAgent: GALAXY,
      deviceSecret: undefined,
    });
    if (!first.accepted) {
      throw new Error('expected the first greeting to be accepted');
    }

    expect(
      greet.execute({
        key: { kind: 'device', deviceId: first.deviceId },
        userAgent: GALAXY,
        deviceSecret: first.deviceSecret,
      }),
    ).toEqual({
      accepted: true,
      deviceId: first.deviceId,
      deviceSecret: first.deviceSecret,
      newCredentials: undefined,
    });
    expect(
      greet.execute({
        key: { kind: 'device', deviceId: first.deviceId },
        userAgent: GALAXY,
        deviceSecret: 'wrong',
      }),
    ).toEqual({ accepted: false });
  });

  it('refuses a remembered phone that shows the device secret of another phone', () => {
    const { openSession, greet } = setup();
    const register = () => {
      const greeting = greet.execute({
        key: { kind: 'invite', token: openSession.execute().token },
        userAgent: GALAXY,
        deviceSecret: undefined,
      });
      if (!greeting.accepted) {
        throw new Error('expected the greeting to be accepted');
      }
      return greeting;
    };
    const phoneA = register();
    const phoneB = register();

    expect(phoneA.deviceId).not.toBe(phoneB.deviceId);
    expect(
      greet.execute({
        key: { kind: 'device', deviceId: phoneA.deviceId },
        userAgent: GALAXY,
        deviceSecret: phoneB.deviceSecret,
      }),
    ).toEqual({ accepted: false });
  });

  it('refuses a remembered phone without a device secret', () => {
    const { openSession, greet } = setup();
    const first = greet.execute({
      key: { kind: 'invite', token: openSession.execute().token },
      userAgent: GALAXY,
      deviceSecret: undefined,
    });
    if (!first.accepted) {
      throw new Error('expected the first greeting to be accepted');
    }

    expect(
      greet.execute({
        key: { kind: 'device', deviceId: first.deviceId },
        userAgent: GALAXY,
        deviceSecret: undefined,
      }),
    ).toEqual({ accepted: false });
  });

  it('drops remote keys of devices that were forgotten', () => {
    const { keys, devices } = setup();
    keys.save({ deviceId: 'gone', key: 'k' });

    new PruneRemoteKeys({ keys, devices }).execute();

    expect(keys.deviceKeys()).toEqual([]);
  });
});
