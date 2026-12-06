import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const OPEN = '/usr/bin/open';

export class FinderReveal {
  constructor(private readonly receiveDirectory: string) {}

  async reveal(name: string): Promise<void> {
    if (basename(name) !== name || name.startsWith('.')) {
      throw new TypeError(`${name} is not a file in the receive folder.`);
    }
    const path = join(this.receiveDirectory, name);
    await stat(path);
    await execFileAsync(OPEN, ['-R', path]);
  }
}
