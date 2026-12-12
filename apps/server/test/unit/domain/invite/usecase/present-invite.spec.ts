import { joinPath } from '@skiff/contract';
import { describe, expect, it } from 'vitest';

import { PresentInvite } from '../../../../../src/domain/invite/usecase/present-invite.js';
import { AnnounceName } from '../../../../../src/domain/network/usecase/announce-name.js';
import { ResolveShareAddress } from '../../../../../src/domain/network/usecase/resolve-share-address.js';
import { MemorySessionStore } from '../../../../../src/domain/session/adapter/memory-session-store.js';
import { OpenSession } from '../../../../../src/domain/session/usecase/open-session.js';
import {
  lan,
  ManualClock,
  RecordingAnnouncer,
  RecordingPresenter,
  SequenceSecrets,
  StaticInterfaces,
} from '../../../../support/fakes.js';

const setup = (remoteLink?: (token: string) => string) => {
  const interfaces = new StaticInterfaces([lan('en0', '172.20.10.3')]);
  const presenter = new RecordingPresenter();
  const announcer = new RecordingAnnouncer();
  const presentInvite = new PresentInvite({
    openSession: new OpenSession({
      store: new MemorySessionStore(),
      secrets: new SequenceSecrets(),
      clock: new ManualClock(),
      inviteTtlMs: 60_000,
    }),
    resolveShareAddress: new ResolveShareAddress(interfaces),
    presenter,
    announceName: new AnnounceName({ announcer, port: 5300 }),
    port: 5300,
    joinPath,
    ...(remoteLink ? { remoteLink } : {}),
  });
  return { interfaces, presenter, presentInvite, announcer };
};

describe('PresentInvite', () => {
  it('announces skiff.local at the share address and follows it', async () => {
    const { interfaces, presenter, presentInvite, announcer } = setup();

    await presentInvite.execute();
    await presentInvite.execute();
    interfaces.interfaces = [lan('en0', '192.168.0.7')];
    await presentInvite.execute();
    interfaces.interfaces = [];
    await presentInvite.execute();

    expect(announcer.calls).toEqual([
      '172.20.10.3:5300',
      '192.168.0.7:5300',
      'stop',
    ]);
    expect(presenter.shown[0]?.localName).toBe('skiff.local:5300');
  });

  it('shows the invite link once while nothing changes', async () => {
    const { presenter, presentInvite } = setup();

    await presentInvite.execute();
    await presentInvite.execute();

    expect(presenter.shown.map((view) => view.url)).toEqual([
      'http://172.20.10.3:5300/join?t=secret-1',
    ]);
  });

  it('shows a new link when the network changes', async () => {
    const { interfaces, presenter, presentInvite } = setup();
    await presentInvite.execute();

    interfaces.interfaces = [lan('en0', '192.168.0.7')];
    await presentInvite.execute();

    expect(presenter.shown.at(-1)?.address).toBe('192.168.0.7');
  });

  it('reports a missing network once and recovers', async () => {
    const { interfaces, presenter, presentInvite } = setup();
    interfaces.interfaces = [];

    await presentInvite.execute();
    await presentInvite.execute();
    expect(presenter.unavailable).toHaveLength(1);

    interfaces.interfaces = [lan('en0', '10.0.0.4')];
    await presentInvite.execute();
    expect(presenter.shown).toHaveLength(1);
  });

  it('adds the remote link for the same invite when remote mode is on', async () => {
    const { presenter, presentInvite } = setup(
      (token) => `https://skiff.test/#s=${token}`,
    );

    await presentInvite.execute();

    expect(presenter.shown[0]?.remoteUrl).toBe(
      'https://skiff.test/#s=secret-1',
    );
  });

  it('leaves the remote link out when remote mode is off', async () => {
    const { presenter, presentInvite } = setup();

    await presentInvite.execute();

    expect(presenter.shown[0]?.remoteUrl).toBeUndefined();
  });
});
