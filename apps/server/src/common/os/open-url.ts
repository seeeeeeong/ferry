import { spawn } from 'node:child_process';

const OPENERS: Partial<Record<NodeJS.Platform, string>> = {
  darwin: '/usr/bin/open',
  linux: 'xdg-open',
};

export const openUrl = (url: string, platform: NodeJS.Platform): boolean => {
  const opener = OPENERS[platform];
  if (opener === undefined) {
    return false;
  }
  const child = spawn(opener, [url], { stdio: 'ignore', detached: true });
  child.once('error', () => undefined);
  child.unref();
  return true;
};
