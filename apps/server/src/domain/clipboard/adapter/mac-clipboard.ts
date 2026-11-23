import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

import type { Clipboard } from '../port/clipboard.js';

const execFileAsync = promisify(execFile);
const PBCOPY = '/usr/bin/pbcopy';
const PBPASTE = '/usr/bin/pbpaste';
const UTF8_ENV = { ...process.env, LANG: 'en_US.UTF-8' };
const MAX_CLIPBOARD_BYTES = 8 * 1024 * 1024;

export class MacClipboard implements Clipboard {
  async read(): Promise<string> {
    const { stdout } = await execFileAsync(PBPASTE, [], {
      env: UTF8_ENV,
      maxBuffer: MAX_CLIPBOARD_BYTES,
    });
    return stdout;
  }

  write(text: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(PBCOPY, [], { env: UTF8_ENV });
      child.once('error', reject);
      child.once('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`pbcopy exited with ${String(code)}`));
        }
      });
      child.stdin.end(text);
    });
  }
}
