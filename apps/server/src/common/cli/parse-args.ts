import { resolve } from 'node:path';
import { parseArgs as parseNodeArgs } from 'node:util';

export interface CliArgs {
  readonly help: boolean;
  readonly control: boolean;
  readonly announceName: boolean;
  readonly openHost: boolean;
  readonly webRoot: string | undefined;
  readonly port: number | undefined;
  readonly directory: string | undefined;
  readonly stateDirectory: string | undefined;
  readonly inviteTtlMinutes: number | undefined;
  readonly benchLog: string | undefined;
  readonly files: readonly string[];
}

export class CliArgsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliArgsError';
  }
}

const positiveInteger = (
  name: string,
  value: string | undefined,
  { allowZero }: { allowZero: boolean },
): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  const minimum = allowZero ? 0 : 1;
  if (!Number.isInteger(parsed) || parsed < minimum) {
    throw new CliArgsError(`--${name} needs a whole number, got "${value}".`);
  }
  return parsed;
};

const withoutLeadingSeparator = (argv: readonly string[]): string[] =>
  argv[0] === '--' ? argv.slice(1) : [...argv];

const OPTIONS = {
  help: { type: 'boolean', short: 'h', default: false },
  control: { type: 'boolean', default: false },
  'no-local-name': { type: 'boolean', default: false },
  'no-open': { type: 'boolean', default: false },
  'web-root': { type: 'string' },
  port: { type: 'string', short: 'p' },
  dir: { type: 'string', short: 'd' },
  'state-dir': { type: 'string' },
  ttl: { type: 'string', short: 't' },
  bench: { type: 'string' },
} as const;

const resolved = (path: string | undefined): string | undefined =>
  path === undefined ? undefined : resolve(path);

const readArgs = (argv: readonly string[]): CliArgs => {
  const { values, positionals } = parseNodeArgs({
    args: withoutLeadingSeparator(argv),
    allowPositionals: true,
    options: OPTIONS,
  });
  return {
    help: values.help,
    control: values.control,
    announceName: !values['no-local-name'],
    openHost: !values['no-open'],
    webRoot: resolved(values['web-root']),
    port: positiveInteger('port', values.port, { allowZero: true }),
    directory: values.dir,
    stateDirectory: resolved(values['state-dir']),
    inviteTtlMinutes: positiveInteger('ttl', values.ttl, {
      allowZero: false,
    }),
    benchLog: values.bench,
    files: positionals,
  };
};

export const parseArgs = (argv: readonly string[]): CliArgs => {
  try {
    return readArgs(argv);
  } catch (error) {
    if (error instanceof CliArgsError) {
      throw error;
    }
    throw new CliArgsError(
      error instanceof Error ? error.message : String(error),
    );
  }
};
