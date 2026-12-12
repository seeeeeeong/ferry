import { join } from 'node:path';

import type { HostEvent, ServerEvent } from '@skiff/contract';

import type { Config } from '../common/config/load-config.js';
import { EventStream } from '../common/events/event-stream.js';
import type { SleepBlocker } from '../common/power/sleep-blocker.js';
import { SystemClock } from '../common/time/system-clock.js';
import { BroadcastClipboardEvents } from '../domain/clipboard/adapter/broadcast-clipboard-events.js';
import { MacClipboard } from '../domain/clipboard/adapter/mac-clipboard.js';
import type { Clipboard } from '../domain/clipboard/port/clipboard.js';
import { HostStateStore } from '../domain/host/adapter/host-state-store.js';
import { StagingFolder } from '../domain/host/adapter/staging-folder.js';
import type { InterfaceSource } from '../domain/network/port/interface-source.js';
import type { NameAnnouncer } from '../domain/network/port/name-announcer.js';
import { BroadcastDeviceEvents } from '../domain/session/adapter/broadcast-device-events.js';
import { CryptoSecrets } from '../domain/session/adapter/crypto-secrets.js';
import { FileDeviceStore } from '../domain/session/adapter/file-device-store.js';
import { MemorySessionStore } from '../domain/session/adapter/memory-session-store.js';
import { PhonePresence } from '../domain/session/adapter/phone-presence.js';
import { DeviceRoster } from '../domain/session/usecase/device-roster.js';
import { PruneStaleDevices } from '../domain/session/usecase/prune-stale-devices.js';
import { BroadcastTransferEvents } from '../domain/transfer/adapter/broadcast-transfer-events.js';
import { MemoryOutbox } from '../domain/transfer/adapter/memory-outbox.js';

export interface SkiffOverrides {
  readonly clipboard?: Clipboard;
  readonly interfaces?: InterfaceSource;
  readonly host?: EventStream<HostEvent>;
  readonly sleepBlocker?: SleepBlocker;
  readonly announcer?: NameAnnouncer;
}

export interface Core {
  readonly config: Config;
  readonly clock: SystemClock;
  readonly secrets: CryptoSecrets;
  readonly sessions: MemorySessionStore;
  readonly devices: FileDeviceStore;
  readonly roster: DeviceRoster;
  readonly presence: PhonePresence;
  readonly outbox: MemoryOutbox;
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
  readonly transferEvents: BroadcastTransferEvents;
  readonly clipboardEvents: BroadcastClipboardEvents;
  readonly clipboard: Clipboard;
  readonly hostToken: string;
  readonly hostState: HostStateStore;
  readonly staging: StagingFolder;
}

const DEVICES_FILE = 'devices.json';
const STAGING_FOLDER = 'staging';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const reportFailure = (
  host: EventStream<HostEvent>,
  error: unknown,
): void => {
  host.publish({ type: 'error', message: messageOf(error) });
};

const openDevices = async (
  config: Config,
  host: EventStream<HostEvent>,
  clock: SystemClock,
): Promise<FileDeviceStore> => {
  const devices = await FileDeviceStore.open({
    path: join(config.stateDirectory, DEVICES_FILE),
    onError: (error) => {
      reportFailure(host, error);
    },
  });
  new PruneStaleDevices({ devices, clock }).execute();
  return devices;
};

export const createCore = async (
  config: Config,
  overrides: SkiffOverrides,
): Promise<Core> => {
  const phone = new EventStream<ServerEvent>();
  const host = overrides.host ?? new EventStream<HostEvent>();
  const clock = new SystemClock();
  const secrets = new CryptoSecrets();
  const hostState = new HostStateStore({
    events: host,
    now: () => clock.now(),
  });
  const devices = await openDevices(config, host, clock);
  const sessions = new MemorySessionStore();
  const roster = new DeviceRoster({
    devices,
    store: sessions,
    events: new BroadcastDeviceEvents(host),
    clock,
  });
  return {
    config,
    clock,
    secrets,
    sessions,
    devices,
    roster,
    presence: new PhonePresence({ roster, graceMs: config.presenceGraceMs }),
    outbox: new MemoryOutbox(),
    phone,
    host,
    transferEvents: new BroadcastTransferEvents({ phone, host }),
    clipboardEvents: new BroadcastClipboardEvents({ phone, host }),
    clipboard: overrides.clipboard ?? new MacClipboard(),
    hostToken: secrets.generate(),
    hostState,
    staging: new StagingFolder(join(config.stateDirectory, STAGING_FOLDER)),
  };
};
