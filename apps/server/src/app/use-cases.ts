import { joinPath } from '@skiff/contract';

import { RandomIds } from '../common/id/random-ids.js';
import { HostEventInvitePresenter } from '../domain/invite/adapter/host-event-invite-presenter.js';
import { PresentInvite } from '../domain/invite/usecase/present-invite.js';
import type { InterfaceSource } from '../domain/network/port/interface-source.js';
import type { AnnounceName } from '../domain/network/usecase/announce-name.js';
import { ResolveShareAddress } from '../domain/network/usecase/resolve-share-address.js';
import { AnswerAccessRequest } from '../domain/session/usecase/answer-access-request.js';
import { ExpireAccessRequests } from '../domain/session/usecase/expire-access-requests.js';
import { ForgetDevice } from '../domain/session/usecase/forget-device.js';
import { OpenSession } from '../domain/session/usecase/open-session.js';
import { RenameDevice } from '../domain/session/usecase/rename-device.js';
import { FsFileInspector } from '../domain/transfer/adapter/fs-file-inspector.js';
import { OfferFile } from '../domain/transfer/usecase/offer-file.js';
import { WithdrawOffer } from '../domain/transfer/usecase/withdraw-offer.js';
import type { Core } from './core.js';

export const transferUseCases = (core: Core) => ({
  offerFile: new OfferFile({
    outbox: core.outbox,
    inspector: new FsFileInspector(),
    ids: new RandomIds(),
    events: core.transferEvents,
    clock: core.clock,
  }),
  withdrawOffer: new WithdrawOffer({
    outbox: core.outbox,
    events: core.transferEvents,
  }),
});

export const deviceUseCases = (core: Core) => {
  const { devices, roster, sessions: store, clock } = core;
  return {
    forgetDevice: new ForgetDevice({
      devices,
      roster,
      connections: core.presence,
    }),
    renameDevice: new RenameDevice({ devices, roster }),
    answerAccessRequest: new AnswerAccessRequest({
      store,
      devices,
      roster,
      clock,
    }),
    expireAccessRequests: new ExpireAccessRequests({ store, roster, clock }),
  };
};

export interface InviteSetup {
  readonly port: number;
  readonly interfaces: InterfaceSource;
  readonly announceName: AnnounceName;
  readonly remoteLink?: (token: string) => string;
}

export const createPresentInvite = (
  core: Core,
  { port, interfaces, announceName, remoteLink }: InviteSetup,
): PresentInvite =>
  new PresentInvite({
    openSession: new OpenSession({
      store: core.sessions,
      secrets: core.secrets,
      clock: core.clock,
      inviteTtlMs: core.config.inviteTtlMs,
    }),
    resolveShareAddress: new ResolveShareAddress(interfaces),
    presenter: new HostEventInvitePresenter(core.host),
    announceName,
    port,
    joinPath,
    ...(remoteLink ? { remoteLink } : {}),
  });
