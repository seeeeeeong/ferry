import { tmpdir } from 'node:os';

import { ROUTES } from '@ferry/contract';
import type { FastifyInstance } from 'fastify';

import { createHttpServer } from '../common/http/http-server.js';
import { deviceOf } from '../common/http/request-device.js';
import { registerRequestGuard } from '../common/http/request-guard.js';
import { registerEventRoute } from '../common/http/server-sent-events.js';
import { trackActivity } from '../common/http/track-activity.js';
import { RandomIds } from '../common/id/random-ids.js';
import { CaffeinateBlocker } from '../common/power/caffeinate-blocker.js';
import { KeepAwake } from '../common/power/keep-awake.js';
import {
  noSleepBlocker,
  type SleepBlocker,
} from '../common/power/sleep-blocker.js';
import { registerBenchRoutes } from '../domain/bench/adapter/bench-routes.js';
import { CsvMeasurementLog } from '../domain/bench/adapter/csv-measurement-log.js';
import { ProcessMemoryGauge } from '../domain/bench/adapter/process-memory-gauge.js';
import { recordHostTransfers } from '../domain/bench/adapter/record-host-transfers.js';
import { RecordMeasurement } from '../domain/bench/usecase/record-measurement.js';
import { registerClipboardRoutes } from '../domain/clipboard/adapter/clipboard-routes.js';
import { CopyImage } from '../domain/clipboard/usecase/copy-image.js';
import { ReceiveText } from '../domain/clipboard/usecase/receive-text.js';
import { ShareText } from '../domain/clipboard/usecase/share-text.js';
import { registerSessionRoutes } from '../domain/session/adapter/session-routes.js';
import { AuthorizeRequest } from '../domain/session/usecase/authorize-request.js';
import { RedeemInvite } from '../domain/session/usecase/redeem-invite.js';
import { FsPartStorage } from '../domain/transfer/adapter/fs-part-storage.js';
import { FsUploadStore } from '../domain/transfer/adapter/fs-upload-store.js';
import { registerTransferRoutes } from '../domain/transfer/adapter/transfer-routes.js';
import { registerUploadRoutes } from '../domain/transfer/adapter/upload-routes.js';
import { AppendChunk } from '../domain/transfer/usecase/append-chunk.js';
import { CancelUpload } from '../domain/transfer/usecase/cancel-upload.js';
import { FinishDownload } from '../domain/transfer/usecase/finish-download.js';
import { ListOutbox } from '../domain/transfer/usecase/list-outbox.js';
import { ListUnfinishedUploads } from '../domain/transfer/usecase/list-unfinished-uploads.js';
import { OpenDownload } from '../domain/transfer/usecase/open-download.js';
import { StartUpload } from '../domain/transfer/usecase/start-upload.js';
import { reportFailure, type Core, type FerryOverrides } from './core.js';

const AWAKE_LINGER_MS = 30_000;
const TRANSFER_ROUTES = [
  { method: 'PATCH', url: ROUTES.upload },
  { method: 'GET', url: ROUTES.download },
  { method: 'GET', url: ROUTES.view },
];

export interface Lifecycle {
  readonly keepAwake: KeepAwake;
  readonly uploads: FsUploadStore;
}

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

const registerSession = (app: FastifyInstance, core: Core): void => {
  registerSessionRoutes(app, {
    redeemInvite: new RedeemInvite({
      store: core.sessions,
      devices: core.devices,
      roster: core.roster,
      secrets: core.secrets,
      clock: core.clock,
    }),
    authorizeRequest: new AuthorizeRequest({
      devices: core.devices,
      secrets: core.secrets,
    }),
  });
};

const registerDownloads = (app: FastifyInstance, core: Core): void => {
  registerTransferRoutes(app, {
    listOutbox: new ListOutbox(core.outbox),
    openDownload: new OpenDownload(core.outbox),
    finishDownload: new FinishDownload({
      outbox: core.outbox,
      events: core.transferEvents,
    }),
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
  const ids = new RandomIds();
  const events = core.transferEvents;
  registerUploadRoutes(app, {
    startUpload: new StartUpload({
      store,
      parts,
      ids,
      events,
      clock: core.clock,
    }),
    appendChunk: new AppendChunk({
      store,
      parts,
      events,
      copyImage: new CopyImage({
        clipboard: core.clipboard,
        events: core.clipboardEvents,
      }),
      clock: core.clock,
    }),
    cancelUpload: new CancelUpload({ store, parts, events }),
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

const registerPhoneEvents = (app: FastifyInstance, core: Core): void => {
  registerEventRoute(app, {
    path: ROUTES.events,
    stream: core.phone,
    onOpen: (request, response) => {
      const deviceId = deviceOf(request);
      if (deviceId !== undefined) {
        core.presence.track(deviceId, response);
      }
    },
  });
};

export const createApp = (core: Core): FastifyInstance =>
  createHttpServer({ webRoot: core.config.webRoot, fallbackRoot: tmpdir() });

export const registerRoutes = async (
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
  registerPhoneEvents(app, core);
  return { keepAwake, uploads };
};
