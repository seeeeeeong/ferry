import { joinPath, type HostEvent } from '@ferry/contract';
import type { FastifyInstance } from 'fastify';

import type { Config } from '../common/config/load-config.js';
import type { EventStream } from '../common/events/event-stream.js';
import { RandomIds } from '../common/id/random-ids.js';
import { HostEventInvitePresenter } from '../domain/invite/adapter/host-event-invite-presenter.js';
import { PresentInvite } from '../domain/invite/usecase/present-invite.js';
import { OsInterfaceSource } from '../domain/network/adapter/os-interface-source.js';
import type { InterfaceSource } from '../domain/network/port/interface-source.js';
import { ResolveShareAddress } from '../domain/network/usecase/resolve-share-address.js';
import { ForgetDevice } from '../domain/session/usecase/forget-device.js';
import { OpenSession } from '../domain/session/usecase/open-session.js';
import { RenameDevice } from '../domain/session/usecase/rename-device.js';
import { FsFileInspector } from '../domain/transfer/adapter/fs-file-inspector.js';
import { OfferFile } from '../domain/transfer/usecase/offer-file.js';
import { WithdrawOffer } from '../domain/transfer/usecase/withdraw-offer.js';
import { createCore, type Core, type FerryOverrides } from './core.js';
import { createApp, registerRoutes, type Lifecycle } from './routes.js';

export type { FerryOverrides } from './core.js';

export interface Ferry {
  readonly app: FastifyInstance;
  readonly port: number;
  readonly host: EventStream<HostEvent>;
  readonly presentInvite: PresentInvite;
  readonly offerFile: OfferFile;
  readonly withdrawOffer: WithdrawOffer;
  readonly forgetDevice: ForgetDevice;
  readonly renameDevice: RenameDevice;
  close(): Promise<void>;
}

const listeningPort = (app: FastifyInstance): number => {
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server is not listening on a TCP port.');
  }
  return address.port;
};

const createOfferFile = (core: Core): OfferFile =>
  new OfferFile({
    outbox: core.outbox,
    inspector: new FsFileInspector(),
    ids: new RandomIds(),
    events: core.transferEvents,
    clock: core.clock,
  });

const createPresentInvite = (
  core: Core,
  port: number,
  interfaces: InterfaceSource,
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
    port,
    joinPath,
  });

const closeFerry = async (
  app: FastifyInstance,
  core: Core,
  lifecycle: Lifecycle,
): Promise<void> => {
  lifecycle.keepAwake.close();
  await app.close();
  await lifecycle.uploads.close();
  await core.devices.close();
};

const deviceUseCases = (core: Core) => ({
  forgetDevice: new ForgetDevice({
    devices: core.devices,
    roster: core.roster,
    connections: core.presence,
  }),
  renameDevice: new RenameDevice({
    devices: core.devices,
    roster: core.roster,
  }),
});

export const startFerry = async (
  config: Config,
  overrides: FerryOverrides = {},
): Promise<Ferry> => {
  const core = await createCore(config, overrides);
  const app = createApp(core);
  const lifecycle = await registerRoutes(app, core, overrides);
  await app.listen({ host: config.host, port: config.port });
  const port = listeningPort(app);
  core.host.publish({
    type: 'ready',
    port,
    receiveDirectory: config.receiveDirectory,
  });
  core.roster.announce();
  return {
    app,
    port,
    host: core.host,
    presentInvite: createPresentInvite(
      core,
      port,
      overrides.interfaces ?? new OsInterfaceSource(),
    ),
    offerFile: createOfferFile(core),
    withdrawOffer: new WithdrawOffer({
      outbox: core.outbox,
      events: core.transferEvents,
    }),
    ...deviceUseCases(core),
    close: () => closeFerry(app, core, lifecycle),
  };
};
