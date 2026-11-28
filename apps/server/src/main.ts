#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface, type Interface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import {
  joinPath,
  ROUTES,
  type HostCommand,
  type HostEvent,
  type ServerEvent,
} from '@ferry/contract';
import type { FastifyInstance } from 'fastify';

import { parseDroppedPaths } from './common/cli/dropped-paths.js';
import { parseHostCommand } from './common/cli/host-commands.js';
import { createJsonLineReporter } from './common/cli/json-line-reporter.js';
import { CliArgsError, parseArgs } from './common/cli/parse-args.js';
import { createTerminalReporter } from './common/cli/terminal-reporter.js';
import { USAGE } from './common/cli/usage.js';
import { loadConfig, type Config } from './common/config/load-config.js';
import { EventStream } from './common/events/event-stream.js';
import { createHttpServer } from './common/http/http-server.js';
import { registerRequestGuard } from './common/http/request-guard.js';
import { registerEventRoute } from './common/http/server-sent-events.js';
import { trackActivity } from './common/http/track-activity.js';
import { RandomIds } from './common/id/random-ids.js';
import { CaffeinateBlocker } from './common/power/caffeinate-blocker.js';
import { KeepAwake } from './common/power/keep-awake.js';
import {
  noSleepBlocker,
  type SleepBlocker,
} from './common/power/sleep-blocker.js';
import { SystemClock } from './common/time/system-clock.js';
import { registerBenchRoutes } from './domain/bench/adapter/bench-routes.js';
import { CsvMeasurementLog } from './domain/bench/adapter/csv-measurement-log.js';
import { ProcessMemoryGauge } from './domain/bench/adapter/process-memory-gauge.js';
import { recordHostTransfers } from './domain/bench/adapter/record-host-transfers.js';
import { RecordMeasurement } from './domain/bench/usecase/record-measurement.js';
import { BroadcastClipboardEvents } from './domain/clipboard/adapter/broadcast-clipboard-events.js';
import { registerClipboardRoutes } from './domain/clipboard/adapter/clipboard-routes.js';
import { MacClipboard } from './domain/clipboard/adapter/mac-clipboard.js';
import type { Clipboard } from './domain/clipboard/port/clipboard.js';
import { CopyImage } from './domain/clipboard/usecase/copy-image.js';
import { ReceiveText } from './domain/clipboard/usecase/receive-text.js';
import { ShareText } from './domain/clipboard/usecase/share-text.js';
import { HostEventInvitePresenter } from './domain/invite/adapter/host-event-invite-presenter.js';
import { PresentInvite } from './domain/invite/usecase/present-invite.js';
import { OsInterfaceSource } from './domain/network/adapter/os-interface-source.js';
import type { InterfaceSource } from './domain/network/port/interface-source.js';
import { ResolveShareAddress } from './domain/network/usecase/resolve-share-address.js';
import { CryptoSecrets } from './domain/session/adapter/crypto-secrets.js';
import { MemorySessionStore } from './domain/session/adapter/memory-session-store.js';
import { registerSessionRoutes } from './domain/session/adapter/session-routes.js';
import { AuthorizeRequest } from './domain/session/usecase/authorize-request.js';
import { OpenSession } from './domain/session/usecase/open-session.js';
import { RedeemInvite } from './domain/session/usecase/redeem-invite.js';
import { BroadcastTransferEvents } from './domain/transfer/adapter/broadcast-transfer-events.js';
import { FsFileInspector } from './domain/transfer/adapter/fs-file-inspector.js';
import { FsPartStorage } from './domain/transfer/adapter/fs-part-storage.js';
import { FsUploadStore } from './domain/transfer/adapter/fs-upload-store.js';
import { MemoryOutbox } from './domain/transfer/adapter/memory-outbox.js';
import { registerTransferRoutes } from './domain/transfer/adapter/transfer-routes.js';
import { registerUploadRoutes } from './domain/transfer/adapter/upload-routes.js';
import { AppendChunk } from './domain/transfer/usecase/append-chunk.js';
import { CancelUpload } from './domain/transfer/usecase/cancel-upload.js';
import { FinishDownload } from './domain/transfer/usecase/finish-download.js';
import { ListOutbox } from './domain/transfer/usecase/list-outbox.js';
import { ListUnfinishedUploads } from './domain/transfer/usecase/list-unfinished-uploads.js';
import { OfferFile } from './domain/transfer/usecase/offer-file.js';
import { OpenDownload } from './domain/transfer/usecase/open-download.js';
import { StartUpload } from './domain/transfer/usecase/start-upload.js';
import { WithdrawOffer } from './domain/transfer/usecase/withdraw-offer.js';

const INVITE_REFRESH_MS = 3_000;
const AWAKE_LINGER_MS = 30_000;
const TRANSFER_ROUTES = [
  { method: 'PATCH', url: ROUTES.upload },
  { method: 'GET', url: ROUTES.download },
  { method: 'GET', url: ROUTES.view },
];

export interface FerryOverrides {
  readonly clipboard?: Clipboard;
  readonly interfaces?: InterfaceSource;
  readonly host?: EventStream<HostEvent>;
  readonly sleepBlocker?: SleepBlocker;
}

export interface Ferry {
  readonly app: FastifyInstance;
  readonly port: number;
  readonly host: EventStream<HostEvent>;
  readonly presentInvite: PresentInvite;
  readonly offerFile: OfferFile;
  readonly withdrawOffer: WithdrawOffer;
  close(): Promise<void>;
}

interface Core {
  readonly config: Config;
  readonly clock: SystemClock;
  readonly secrets: CryptoSecrets;
  readonly sessions: MemorySessionStore;
  readonly outbox: MemoryOutbox;
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
  readonly transferEvents: BroadcastTransferEvents;
  readonly clipboardEvents: BroadcastClipboardEvents;
  readonly clipboard: Clipboard;
}

const listeningPort = (app: FastifyInstance): number => {
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server is not listening on a TCP port.');
  }
  return address.port;
};

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const reportFailure = (host: EventStream<HostEvent>, error: unknown): void => {
  host.publish({ type: 'error', message: messageOf(error) });
};

const defaultSleepBlocker = (): SleepBlocker =>
  process.platform === 'darwin' ? new CaffeinateBlocker() : noSleepBlocker;

const keepAwakeDuringTransfers = (
  app: FastifyInstance,
  overrides: FerryOverrides,
): KeepAwake => {
  const keepAwake = new KeepAwake({
    blocker: overrides.sleepBlocker ?? defaultSleepBlocker(),
    lingerMs: AWAKE_LINGER_MS,
  });
  trackActivity(app, TRANSFER_ROUTES, keepAwake);
  return keepAwake;
};

const createCore = (config: Config, overrides: FerryOverrides): Core => {
  const phone = new EventStream<ServerEvent>();
  const host = overrides.host ?? new EventStream<HostEvent>();
  return {
    config,
    clock: new SystemClock(),
    secrets: new CryptoSecrets(),
    sessions: new MemorySessionStore(),
    outbox: new MemoryOutbox(),
    phone,
    host,
    transferEvents: new BroadcastTransferEvents({ phone, host }),
    clipboardEvents: new BroadcastClipboardEvents({ phone, host }),
    clipboard: overrides.clipboard ?? new MacClipboard(),
  };
};

const registerSession = (app: FastifyInstance, core: Core): void => {
  registerSessionRoutes(app, {
    redeemInvite: new RedeemInvite({
      store: core.sessions,
      secrets: core.secrets,
      clock: core.clock,
    }),
    authorizeRequest: new AuthorizeRequest(core.sessions),
  });
};

const registerDownloads = (app: FastifyInstance, core: Core): void => {
  registerTransferRoutes(app, {
    listOutbox: new ListOutbox(core.outbox),
    openDownload: new OpenDownload(core.outbox),
    finishDownload: new FinishDownload(core.transferEvents),
    receiveDirectory: core.config.receiveDirectory,
    idleTimeoutMs: core.config.downloadIdleTimeoutMs,
  });
};

const restoreUploads = async (core: Core): Promise<FsUploadStore> => {
  const report = (error: unknown): void => {
    reportFailure(core.host, error);
  };
  const store = new FsUploadStore({
    directory: core.config.receiveDirectory,
    onError: report,
  });
  await store.restore(core.clock.now()).catch(report);
  return store;
};

const registerTransfer = async (
  app: FastifyInstance,
  core: Core,
): Promise<FsUploadStore> => {
  const parts = await FsPartStorage.at(core.config.receiveDirectory);
  const store = await restoreUploads(core);
  registerUploadRoutes(app, {
    startUpload: new StartUpload({
      store,
      parts,
      ids: new RandomIds(),
      events: core.transferEvents,
      clock: core.clock,
    }),
    appendChunk: new AppendChunk({
      store,
      parts,
      events: core.transferEvents,
      copyImage: new CopyImage({
        clipboard: core.clipboard,
        events: core.clipboardEvents,
      }),
      clock: core.clock,
    }),
    cancelUpload: new CancelUpload({
      store,
      parts,
      events: core.transferEvents,
    }),
    listUnfinished: new ListUnfinishedUploads(store),
  });
  registerDownloads(app, core);
  return store;
};

const registerClipboard = (app: FastifyInstance, core: Core): void => {
  registerClipboardRoutes(app, {
    receiveText: new ReceiveText({
      clipboard: core.clipboard,
      events: core.clipboardEvents,
    }),
    shareText: new ShareText(core.clipboard),
  });
};

const registerBench = (app: FastifyInstance, core: Core): void => {
  if (core.config.benchLog === undefined) {
    return;
  }
  const record = new RecordMeasurement({
    log: new CsvMeasurementLog(core.config.benchLog),
    memory: new ProcessMemoryGauge(),
    clock: core.clock,
  });
  registerBenchRoutes(app, record);
  recordHostTransfers(core.host, record);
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

interface Lifecycle {
  readonly keepAwake: KeepAwake;
  readonly uploads: FsUploadStore;
}

const registerRoutes = async (
  app: FastifyInstance,
  core: Core,
  overrides: FerryOverrides,
): Promise<Lifecycle> => {
  registerRequestGuard(app);
  const keepAwake = keepAwakeDuringTransfers(app, overrides);
  registerSession(app, core);
  const uploads = await registerTransfer(app, core);
  registerClipboard(app, core);
  registerBench(app, core);
  registerEventRoute(app, ROUTES.events, core.phone);
  return { keepAwake, uploads };
};

const closeFerry = async (
  app: FastifyInstance,
  lifecycle: Lifecycle,
): Promise<void> => {
  lifecycle.keepAwake.close();
  await app.close();
  await lifecycle.uploads.close();
};

export const startFerry = async (
  config: Config,
  overrides: FerryOverrides = {},
): Promise<Ferry> => {
  const core = createCore(config, overrides);
  const app = createHttpServer({
    webRoot: config.webRoot,
    fallbackRoot: tmpdir(),
  });
  const lifecycle = await registerRoutes(app, core, overrides);
  await app.listen({ host: config.host, port: config.port });
  const port = listeningPort(app);
  core.host.publish({
    type: 'ready',
    port,
    receiveDirectory: config.receiveDirectory,
  });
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
    close: () => closeFerry(app, lifecycle),
  };
};

const defaultWebRoot = (): string | undefined => {
  const root = fileURLToPath(new URL('../../web/dist', import.meta.url));
  return existsSync(join(root, 'index.html')) ? root : undefined;
};

const offerAll = async (
  ferry: Ferry,
  paths: readonly string[],
): Promise<void> => {
  for (const path of paths) {
    await ferry.offerFile.execute(path).catch((error: unknown) => {
      reportFailure(ferry.host, error);
    });
  }
};

const runCommand = async (
  ferry: Ferry,
  command: HostCommand,
): Promise<void> => {
  if (command.command === 'offer') {
    await offerAll(ferry, [command.path]);
    return;
  }
  ferry.withdrawOffer.execute(command.id);
};

const handleControlLine = (ferry: Ferry, line: string): void => {
  const command = parseHostCommand(line);
  if (!command) {
    reportFailure(ferry.host, new Error(`Unknown command: ${line}`));
    return;
  }
  runCommand(ferry, command).catch((error: unknown) => {
    reportFailure(ferry.host, error);
  });
};

const listenToStdin = (ferry: Ferry, control: boolean): Interface => {
  const lines = createInterface({ input: process.stdin });
  lines.on('line', (line) => {
    if (control) {
      handleControlLine(ferry, line);
      return;
    }
    void offerAll(ferry, parseDroppedPaths(line));
  });
  return lines;
};

const keepRunning = (ferry: Ferry, control: boolean): void => {
  const refresh = setInterval(() => {
    ferry.presentInvite.execute().catch((error: unknown) => {
      reportFailure(ferry.host, error);
    });
  }, INVITE_REFRESH_MS);
  const lines = listenToStdin(ferry, control);
  const shutdown = (): void => {
    clearInterval(refresh);
    lines.close();
    void ferry.close().then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  if (control) {
    lines.once('close', shutdown);
  }
};

const writeStdout = (text: string): void => {
  process.stdout.write(text);
};

const runCli = async (): Promise<void> => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  const config = loadConfig(args, {
    homeDirectory: homedir(),
    webRoot: args.webRoot === undefined ? defaultWebRoot() : undefined,
  });
  const host = new EventStream<HostEvent>();
  host.subscribe(
    args.control
      ? createJsonLineReporter(writeStdout)
      : createTerminalReporter(writeStdout),
  );
  if (!config.webRoot) {
    reportFailure(host, new Error('The phone page is not built yet.'));
  }
  const ferry = await startFerry(config, { host });
  await ferry.presentInvite.execute();
  await offerAll(ferry, config.files);
  keepRunning(ferry, args.control);
};

if (import.meta.main) {
  runCli().catch((error: unknown) => {
    console.error(
      error instanceof CliArgsError ? `${error.message}\n\n${USAGE}` : error,
    );
    process.exitCode = 1;
  });
}
