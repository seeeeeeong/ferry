import { join } from 'node:path';

import type { CliArgs } from '../cli/parse-args.js';

export interface Config {
  readonly host: string;
  readonly port: number;
  readonly receiveDirectory: string;
  readonly inviteTtlMs: number;
  readonly webRoot: string | undefined;
  readonly benchLog: string | undefined;
  readonly files: readonly string[];
}

export interface ConfigDefaults {
  readonly homeDirectory: string;
  readonly webRoot: string | undefined;
}

const DEFAULT_INVITE_TTL_MINUTES = 10;
const MINUTE_MS = 60_000;

export const loadConfig = (
  args: CliArgs,
  defaults: ConfigDefaults,
): Config => ({
  host: '0.0.0.0',
  port: args.port ?? 0,
  receiveDirectory: args.directory ?? join(defaults.homeDirectory, 'Downloads'),
  inviteTtlMs:
    (args.inviteTtlMinutes ?? DEFAULT_INVITE_TTL_MINUTES) * MINUTE_MS,
  webRoot: args.webRoot ?? defaults.webRoot,
  benchLog: args.benchLog,
  files: args.files,
});
