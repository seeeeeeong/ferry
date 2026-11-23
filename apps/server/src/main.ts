#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { joinPath, ROUTES, type ServerEvent } from '@localdrop/contract';
import type { FastifyInstance } from 'fastify';

import { parseDroppedPaths } from './common/cli/dropped-paths.js';
import { CliArgsError, parseArgs } from './common/cli/parse-args.js';
import { USAGE } from './common/cli/usage.js';
import { loadConfig, type Config } from './common/config/load-config.js';
import { EventStream } from './common/events/event-stream.js';
import { createHttpServer } from './common/http/http-server.js';
import { registerEventRoute } from './common/http/server-sent-events.js';
import { RandomIds } from './common/id/random-ids.js';
import { SystemClock } from './common/time/system-clock.js';
import { BroadcastClipboardEvents } from './domain/clipboard/adapter/broadcast-clipboard-events.js';
import { registerClipboardRoutes } from './domain/clipboard/adapter/clipboard-routes.js';
import { MacClipboard } from './domain/clipboard/adapter/mac-clipboard.js';
import type { Clipboard } from './domain/clipboard/port/clipboard.js';
import { ReceiveText } from './domain/clipboard/usecase/receive-text.js';
import { ShareText } from './domain/clipboard/usecase/share-text.js';
import { TerminalInvitePresenter } from './domain/invite/adapter/terminal-invite-presenter.js';
import type { InvitePresenter } from './domain/invite/port/invite-presenter.js';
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
import { FsFileStorage } from './domain/transfer/adapter/fs-file-storage.js';
import { MemoryOutbox } from './domain/transfer/adapter/memory-outbox.js';
import { registerTransferRoutes } from './domain/transfer/adapter/transfer-routes.js';
import { ListOutbox } from './domain/transfer/usecase/list-outbox.js';
import { OfferFile } from './domain/transfer/usecase/offer-file.js';
import { OpenDownload } from './domain/transfer/usecase/open-download.js';
import { ReceiveFiles } from './domain/transfer/usecase/receive-files.js';

const INVITE_REFRESH_MS = 3_000;

export interface LocaldropOverrides {
  readonly clipboard?: Clipboard;
  readonly presenter?: InvitePresenter;
  readonly interfaces?: InterfaceSource;
  readonly log?: (line: string) => void;
}

export interface Localdrop {
  readonly app: FastifyInstance;
  readonly port: number;
  readonly presentInvite: PresentInvite;
  readonly offerFile: OfferFile;
  close(): Promise<void>;
}

const listeningPort = (app: FastifyInstance): number => {
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server is not listening on a TCP port.');
  }
  return address.port;
};

export const startLocaldrop = async (
  config: Config,
  overrides: LocaldropOverrides = {},
): Promise<Localdrop> => {
  const log = overrides.log ?? ((line: string) => console.log(line));
  const clock = new SystemClock();
  const secrets = new CryptoSecrets();
  const sessions = new MemorySessionStore();
  const outbox = new MemoryOutbox();
  const events = new EventStream<ServerEvent>();
  const transferEvents = new BroadcastTransferEvents(events, log);
  const clipboard = overrides.clipboard ?? new MacClipboard();

  const openSession = new OpenSession({
    store: sessions,
    secrets,
    clock,
    inviteTtlMs: config.inviteTtlMs,
  });
  const offerFile = new OfferFile({
    outbox,
    inspector: new FsFileInspector(),
    ids: new RandomIds(),
    events: transferEvents,
    clock,
  });

  const app = createHttpServer({
    webRoot: config.webRoot,
    fallbackRoot: tmpdir(),
  });
  registerSessionRoutes(app, {
    redeemInvite: new RedeemInvite({ store: sessions, secrets, clock }),
    authorizeRequest: new AuthorizeRequest(sessions),
    trustLoopback: config.trustLoopback,
  });
  registerTransferRoutes(app, {
    receiveFiles: new ReceiveFiles({
      storage: await FsFileStorage.at(config.receiveDirectory),
      events: transferEvents,
      clock,
    }),
    listOutbox: new ListOutbox(outbox),
    openDownload: new OpenDownload(outbox),
    log,
  });
  registerClipboardRoutes(app, {
    receiveText: new ReceiveText({
      clipboard,
      events: new BroadcastClipboardEvents(events, log),
    }),
    shareText: new ShareText(clipboard),
  });
  registerEventRoute(app, ROUTES.events, events);

  await app.listen({ host: config.host, port: config.port });
  const port = listeningPort(app);

  const presentInvite = new PresentInvite({
    openSession,
    resolveShareAddress: new ResolveShareAddress(
      overrides.interfaces ?? new OsInterfaceSource(),
    ),
    presenter: overrides.presenter ?? new TerminalInvitePresenter(),
    port,
    joinPath,
  });

  return { app, port, presentInvite, offerFile, close: () => app.close() };
};

const defaultWebRoot = (): string | undefined => {
  const root = fileURLToPath(new URL('../../web/dist', import.meta.url));
  return existsSync(join(root, 'index.html')) ? root : undefined;
};

const offerAll = async (
  offerFile: OfferFile,
  paths: readonly string[],
): Promise<void> => {
  for (const path of paths) {
    await offerFile.execute(path).catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
    });
  }
};

const runCli = async (): Promise<void> => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  const config = loadConfig(args, {
    homeDirectory: homedir(),
    webRoot: defaultWebRoot(),
  });
  if (!config.webRoot) {
    console.warn('The phone page is not built yet. Run `pnpm build` first.');
  }
  const localdrop = await startLocaldrop(config);
  await localdrop.presentInvite.execute();
  console.log(`Saving files from the phone to ${config.receiveDirectory}`);
  console.log('Drag files here and press Enter to send them to the phone.');
  await offerAll(localdrop.offerFile, config.files);

  const refresh = setInterval(() => {
    localdrop.presentInvite.execute().catch((error: unknown) => {
      console.error(error);
    });
  }, INVITE_REFRESH_MS);

  const lines = createInterface({ input: process.stdin });
  lines.on('line', (line) => {
    void offerAll(localdrop.offerFile, parseDroppedPaths(line));
  });

  process.once('SIGINT', () => {
    clearInterval(refresh);
    lines.close();
    void localdrop.close().then(() => process.exit(0));
  });
};

if (import.meta.main) {
  runCli().catch((error: unknown) => {
    if (error instanceof CliArgsError) {
      console.error(`${error.message}\n\n${USAGE}`);
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  });
}
