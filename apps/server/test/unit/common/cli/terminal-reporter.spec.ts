import type { HostEvent } from '@localdrop/contract';
import { describe, expect, it } from 'vitest';

import { createJsonLineReporter } from '../../../../src/common/cli/json-line-reporter.js';
import { createTerminalReporter } from '../../../../src/common/cli/terminal-reporter.js';

const collect = async (events: HostEvent[]): Promise<string> => {
  let output = '';
  const report = createTerminalReporter((text) => {
    output += text;
  });
  for (const event of events) {
    report(event);
  }
  await new Promise((resolve) => setTimeout(resolve, 50));
  return output;
};

describe('createTerminalReporter', () => {
  it('prints transfers with size and speed in order', async () => {
    const output = await collect([
      {
        type: 'files-received',
        files: [{ name: 'a.mov', size: 50_000_000, elapsedMs: 1000 }],
      },
      {
        type: 'download-finished',
        id: '1',
        name: 'b.pdf',
        size: 1000,
        elapsedMs: 0,
      },
      { type: 'error', message: 'nope' },
    ]);

    expect(output).toBe(
      'Received a.mov (50.0 MB, 50.0 MB/s)\nSent b.pdf (1.0 KB, -)\nError: nope\n',
    );
  });

  it('draws a QR code before the invite link', async () => {
    const output = await collect([
      {
        type: 'invite',
        url: 'http://10.0.0.2:5300/join?t=x',
        address: '10.0.0.2',
        interfaceName: 'en0',
        alternatives: [],
        expiresAt: new Date(0).toISOString(),
      },
    ]);

    expect(output).toMatch(/[▀▄█]/u);
    expect(output).toContain('  http://10.0.0.2:5300/join?t=x\n');
  });
});

describe('createJsonLineReporter', () => {
  it('writes one JSON object per line', () => {
    const lines: string[] = [];
    createJsonLineReporter((text) => lines.push(text))({
      type: 'text-received',
      length: 3,
    });

    expect(lines).toEqual(['{"type":"text-received","length":3}\n']);
  });
});
