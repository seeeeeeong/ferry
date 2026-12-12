import { join } from 'node:path';

import type { CliArgs, RemoteArgs } from '../cli/parse-args.js';

export interface Config {
  readonly host: string;
  readonly ports: readonly number[];
  readonly announceName: boolean;
  readonly receiveDirectory: string;
  readonly stateDirectory: string;
  readonly inviteTtlMs: number;
  readonly downloadIdleTimeoutMs: number;
  readonly presenceGraceMs: number;
  readonly webRoot: string | undefined;
  readonly benchLog: string | undefined;
  readonly remote: RemoteArgs | undefined;
  readonly files: readonly string[];
}

export interface ConfigDefaults {
  readonly homeDirectory: string;
  readonly webRoot: string | undefined;
  readonly platform: NodeJS.Platform;
  readonly xdgStateHome: string | undefined;
}

const DEFAULT_INVITE_TTL_MINUTES = 10;
const MINUTE_MS = 60_000;
const DOWNLOAD_IDLE_TIMEOUT_MS = 2 * MINUTE_MS;
const PRESENCE_GRACE_MS = 5000;
const PREFERRED_PORTS = [80, 0];

const defaultStateDirectory = (defaults: ConfigDefaults): string =>
  defaults.platform === 'darwin'
    ? join(defaults.homeDirectory, 'Library', 'Application Support', 'skiff')
    : join(
        defaults.xdgStateHome ??
          join(defaults.homeDirectory, '.local', 'state'),
        'skiff',
      );

export const loadConfig = (
  args: CliArgs,
  defaults: ConfigDefaults,
): Config => ({
  host: '0.0.0.0',
  ports: args.port === undefined ? PREFERRED_PORTS : [args.port],
  announceName: args.announceName && defaults.platform === 'darwin',
  receiveDirectory: args.directory ?? join(defaults.homeDirectory, 'Downloads'),
  stateDirectory: args.stateDirectory ?? defaultStateDirectory(defaults),
  inviteTtlMs:
    (args.inviteTtlMinutes ?? DEFAULT_INVITE_TTL_MINUTES) * MINUTE_MS,
  downloadIdleTimeoutMs: DOWNLOAD_IDLE_TIMEOUT_MS,
  presenceGraceMs: PRESENCE_GRACE_MS,
  webRoot: args.webRoot ?? defaults.webRoot,
  benchLog: args.benchLog,
  remote: args.remote,
  files: args.files,
});
