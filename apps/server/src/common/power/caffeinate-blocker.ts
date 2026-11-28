import { spawn, type ChildProcess } from 'node:child_process';

import type { SleepBlocker } from './sleep-blocker.js';

const CAFFEINATE = '/usr/bin/caffeinate';

export class CaffeinateBlocker implements SleepBlocker {
  private child: ChildProcess | undefined;

  start(): void {
    const child = spawn(CAFFEINATE, ['-i', '-w', String(process.pid)], {
      stdio: 'ignore',
    });
    const forget = (): void => {
      if (this.child === child) {
        this.child = undefined;
      }
    };
    child.once('error', forget);
    child.once('exit', forget);
    this.child = child;
  }

  stop(): void {
    this.child?.kill();
    this.child = undefined;
  }
}
