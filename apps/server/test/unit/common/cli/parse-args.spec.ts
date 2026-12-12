import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CliArgsError,
  parseArgs,
} from '../../../../src/common/cli/parse-args.js';

describe('parseArgs', () => {
  it('reads options and files', () => {
    expect(
      parseArgs([
        '-p',
        '5300',
        '--dir',
        '/tmp/in',
        '-t',
        '5',
        '--bench',
        '/tmp/bench.csv',
        'a.mov',
      ]),
    ).toEqual({
      help: false,
      control: false,
      announceName: true,
      openHost: true,
      webRoot: undefined,
      port: 5300,
      directory: '/tmp/in',
      inviteTtlMinutes: 5,
      benchLog: '/tmp/bench.csv',
      files: ['a.mov'],
    });
  });

  it('turns a relative web root into an absolute path', () => {
    expect(parseArgs(['--web-root', 'web/dist']).webRoot).toBe(
      resolve('web/dist'),
    );
  });

  it('reads the state folder and the switch for skiff.local', () => {
    expect(
      parseArgs(['--state-dir', 'state', '--no-local-name']),
    ).toMatchObject({
      stateDirectory: resolve('state'),
      announceName: false,
    });
  });

  it('ignores the separator pnpm passes before the options', () => {
    expect(parseArgs(['--', '--bench', 'run.csv', 'a.mov'])).toMatchObject({
      benchLog: 'run.csv',
      files: ['a.mov'],
    });
  });

  it.each([[['--port', 'abc']], [['--ttl', '0']], [['--unknown']]])(
    'rejects %j',
    (argv) => {
      expect(() => parseArgs(argv)).toThrow(CliArgsError);
    },
  );

  it('turns on remote mode with a signaling server and a phone page', () => {
    expect(
      parseArgs([
        '--signal',
        'wss://signal.test',
        '--remote-page',
        'https://skiff.test/',
      ]).remote,
    ).toEqual({
      signalUrl: 'wss://signal.test',
      pageUrl: 'https://skiff.test/',
    });
    expect(parseArgs([]).remote).toBeUndefined();
  });

  it('needs both remote options and proper schemes', () => {
    expect(() => parseArgs(['--signal', 'wss://signal.test'])).toThrow(
      CliArgsError,
    );
    expect(() =>
      parseArgs([
        '--signal',
        'https://signal.test',
        '--remote-page',
        'https://skiff.test/',
      ]),
    ).toThrow(CliArgsError);
  });
});
