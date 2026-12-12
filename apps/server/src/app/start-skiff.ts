import { HOST_TOKEN_FRAGMENT, ROUTES, type HostCommand } from '@skiff/contract';
import type { FastifyInstance } from 'fastify';

import type { Config } from '../common/config/load-config.js';
import { readComputerName } from '../common/os/computer-name.js';
import { FinderReveal } from '../domain/host/adapter/finder-reveal.js';
import { DnsSdAnnouncer } from '../domain/network/adapter/dns-sd-announcer.js';
import { OsInterfaceSource } from '../domain/network/adapter/os-interface-source.js';
import { AnnounceName } from '../domain/network/usecase/announce-name.js';
import { createCore, type Core, type SkiffOverrides } from './core.js';
import { runHostCommand } from './host-command.js';
import { startRemote, type RemoteRunning } from './remote.js';
import { createApp, registerRoutes, type Lifecycle } from './routes.js';
import type { Skiff } from './skiff.js';
import {
  createPresentInvite,
  deviceUseCases,
  transferUseCases,
} from './use-cases.js';

export type { SkiffOverrides } from './core.js';
export type { Skiff } from './skiff.js';

const HTTP_PORT = 80;

interface Running {
  readonly app: FastifyInstance;
  readonly core: Core;
  readonly lifecycle: Lifecycle;
  readonly announceName: AnnounceName;
  readonly port: number;
}

interface LateBindings {
  announceName?: AnnounceName;
  skiff?: Skiff;
}

const listeningPort = (app: FastifyInstance): number => {
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server is not listening on a TCP port.');
  }
  return address.port;
};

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

const runLate = (late: LateBindings, command: HostCommand): Promise<void> =>
  late.skiff
    ? runHostCommand(late.skiff, command)
    : Promise.reject(new Error('skiff is still starting.'));

const listen = async (
  core: Core,
  overrides: SkiffOverrides,
  late: LateBindings,
): Promise<Running> => {
  const app = createApp(core);
  await core.staging.clear();
  const lifecycle = await registerRoutes(app, core, {
    overrides,
    identity: {
      macName: await readComputerName(process.platform),
      localAuthority: () => late.announceName?.localAuthority(),
    },
    runCommand: (command) => runLate(late, command),
  });
  const port = await listenOnFirstFreePort(app, core.config);
  const announceName = new AnnounceName({
    announcer:
      overrides.announcer ??
      (core.config.announceName ? new DnsSdAnnouncer() : undefined),
    port,
  });
  return { app, core, lifecycle, announceName, port };
};

const closeSkiff = async ({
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
  await core.staging.clear();
};

const startRemoteIfAsked = (core: Core): Promise<RemoteRunning | undefined> =>
  core.config.remote
    ? startRemote(core, core.config.remote)
    : Promise.resolve(undefined);

const closeAll = async (
  running: Running,
  remote: RemoteRunning | undefined,
): Promise<void> => {
  await remote?.stop();
  await closeSkiff(running);
};

const hostUrlOf = (port: number, token: string): string => {
  const authority =
    port === HTTP_PORT ? '127.0.0.1' : `127.0.0.1:${String(port)}`;
  return `http://${authority}${ROUTES.hostPage}#${HOST_TOKEN_FRAGMENT}=${token}`;
};

export const startSkiff = async (
  config: Config,
  overrides: SkiffOverrides = {},
): Promise<Skiff> => {
  const core = await createCore(config, overrides);
  const late: LateBindings = {};
  const running = await listen(core, overrides, late);
  const remote = await startRemoteIfAsked(core);
  const { app, port, announceName } = running;
  late.announceName = announceName;
  const hostUrl = hostUrlOf(port, core.hostToken);
  const reveal = new FinderReveal(config.receiveDirectory);
  const skiff: Skiff = {
    app,
    port,
    hostUrl,
    host: core.host,
    presentInvite: createPresentInvite(core, {
      port,
      interfaces: overrides.interfaces ?? new OsInterfaceSource(),
      announceName,
      ...(remote ? { remoteLink: remote.remoteLink } : {}),
    }),
    ...transferUseCases(core),
    ...deviceUseCases(core),
    revealReceived: (name) => reveal.reveal(name),
    close: () => closeAll(running, remote),
  };
  late.skiff = skiff;
  core.host.publish({
    type: 'ready',
    port,
    receiveDirectory: config.receiveDirectory,
    hostUrl,
  });
  core.roster.announce();
  return skiff;
};
