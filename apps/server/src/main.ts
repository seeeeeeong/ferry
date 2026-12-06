#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface, type Interface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import type { HostEvent } from '@ferry/contract';

import { reportFailure } from './app/core.js';
import { runHostCommand } from './app/host-command.js';
import { startFerry, type Ferry } from './app/start-ferry.js';
import { parseDroppedPaths } from './common/cli/dropped-paths.js';
import { parseHostCommand } from './common/cli/host-commands.js';
import { createJsonLineReporter } from './common/cli/json-line-reporter.js';
import { CliArgsError, parseArgs } from './common/cli/parse-args.js';
import { createTerminalReporter } from './common/cli/terminal-reporter.js';
import { USAGE } from './common/cli/usage.js';
import { loadConfig } from './common/config/load-config.js';
import { EventStream } from './common/events/event-stream.js';
import { openUrl } from './common/os/open-url.js';

export {
  startFerry,
  type Ferry,
  type FerryOverrides,
} from './app/start-ferry.js';

const INVITE_REFRESH_MS = 3_000;

const defaultWebRoot = (): string | undefined => {
  const root = fileURLToPath(new URL('../../web/dist', import.meta.url));
  return existsSync(join(root, 'index.html')) ? root : undefined;
};

const offerAll = async (
  ferry: Ferry,
  paths: readonly string[],
): Promise<void> => {
  for (const path of paths) {
    await ferry.offerFile.execute({ path }).catch((error: unknown) => {
      reportFailure(ferry.host, error);
    });
  }
};

const handleControlLine = (ferry: Ferry, line: string): void => {
  const command = parseHostCommand(line);
  if (!command) {
    reportFailure(ferry.host, new Error(`Unknown command: ${line}`));
    return;
  }
  runHostCommand(ferry, command).catch((error: unknown) => {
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
    ferry.expireAccessRequests.execute();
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
    platform: process.platform,
    xdgStateHome: process.env.XDG_STATE_HOME,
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
  if (!args.control && args.openHost) {
    openUrl(ferry.hostUrl, process.platform);
  }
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
