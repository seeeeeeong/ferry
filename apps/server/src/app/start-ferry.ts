import { joinPath, type HostEvent } from '@ferry/contract';
import type { FastifyInstance } from 'fastify';

import type { Config } from '../common/config/load-config.js';
import type { EventStream } from '../common/events/event-stream.js';
import { RandomIds } from '../common/id/random-ids.js';
import { readComputerName } from '../common/os/computer-name.js';
import { HostEventInvitePresenter } from '../domain/invite/adapter/host-event-invite-presenter.js';
import { PresentInvite } from '../domain/invite/usecase/present-invite.js';
import { DnsSdAnnouncer } from '../domain/network/adapter/dns-sd-announcer.js';
import { OsInterfaceSource } from '../domain/network/adapter/os-interface-source.js';
import type { InterfaceSource } from '../domain/network/port/interface-source.js';
import { AnnounceName } from '../domain/network/usecase/announce-name.js';
import { ResolveShareAddress } from '../domain/network/usecase/resolve-share-address.js';
import { AnswerAccessRequest } from '../domain/session/usecase/answer-access-request.js';
import { ExpireAccessRequests } from '../domain/session/usecase/expire-access-requests.js';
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
  readonly answerAccessRequest: AnswerAccessRequest;
  readonly expireAccessRequests: ExpireAccessRequests;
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

interface InviteSetup {
  readonly port: number;
  readonly interfaces: InterfaceSource;
  readonly announceName: AnnounceName;
}

const createPresentInvite = (
  core: Core,
  { port, interfaces, announceName }: InviteSetup,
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
  });

interface Running {
  readonly app: FastifyInstance;
  readonly core: Core;
  readonly lifecycle: Lifecycle;
  readonly announceName: AnnounceName;
}

const closeFerry = async ({
  app,
  core,
  lifecycle,
  announceName,
}: Running): Promise<void> => {
  announceName.stop();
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
  answerAccessRequest: new AnswerAccessRequest({
    store: core.sessions,
    devices: core.devices,
    roster: core.roster,
    clock: core.clock,
  }),
  expireAccessRequests: new ExpireAccessRequests({
    store: core.sessions,
    roster: core.roster,
    clock: core.clock,
  }),
});

const isPortRefused = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error.code === 'EADDRINUSE' || error.code === 'EACCES');

const listenOnFirstFreePort = async (
  app: FastifyInstance,
  config: Config,
): Promise<number> => {
  const [port = 0, ...fallbacks] = config.ports;
  try {
    await app.listen({ host: config.host, port });
    return listeningPort(app);
  } catch (error) {
    if (fallbacks.length === 0 || !isPortRefused(error)) {
      throw error;
    }
    return listenOnFirstFreePort(app, { ...config, ports: fallbacks });
  }
};

interface Listening extends Running {
  readonly port: number;
}

const listen = async (
  core: Core,
  overrides: FerryOverrides,
): Promise<Listening> => {
  const { config } = core;
  const app = createApp(core);
  const naming: { announceName?: AnnounceName } = {};
  const lifecycle = await registerRoutes(app, core, {
    overrides,
    identity: {
      macName: await readComputerName(process.platform),
      localAuthority: () => naming.announceName?.localAuthority(),
    },
  });
  const port = await listenOnFirstFreePort(app, config);
  const announceName = new AnnounceName({
    announcer:
      overrides.announcer ??
      (config.announceName ? new DnsSdAnnouncer() : undefined),
    port,
  });
  naming.announceName = announceName;
  return { app, core, lifecycle, announceName, port };
};

export const startFerry = async (
  config: Config,
  overrides: FerryOverrides = {},
): Promise<Ferry> => {
  const core = await createCore(config, overrides);
  const running = await listen(core, overrides);
  const { app, port, announceName } = running;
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
    presentInvite: createPresentInvite(core, {
      port,
      interfaces: overrides.interfaces ?? new OsInterfaceSource(),
      announceName,
    }),
    offerFile: createOfferFile(core),
    withdrawOffer: new WithdrawOffer({
      outbox: core.outbox,
      events: core.transferEvents,
    }),
    ...deviceUseCases(core),
    close: () => closeFerry(running),
  };
};
