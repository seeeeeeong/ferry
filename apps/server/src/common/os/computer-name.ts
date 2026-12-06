import { execFile } from 'node:child_process';
import { hostname } from 'node:os';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SCUTIL = '/usr/sbin/scutil';

const fallbackName = (): string => hostname().replace(/\.local$/, '');

export const readComputerName = async (
  platform: NodeJS.Platform,
): Promise<string> => {
  if (platform !== 'darwin') {
    return fallbackName();
  }
  try {
    const { stdout } = await execFileAsync(SCUTIL, ['--get', 'ComputerName']);
    return stdout.trim() || fallbackName();
  } catch {
    return fallbackName();
  }
};
