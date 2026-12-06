import { spawn, type ChildProcess } from 'node:child_process';

import {
  LOCAL_HOST_LABEL,
  LOCAL_HOST_NAME,
  type NameRecord,
} from '../model/local-name.js';
import type { NameAnnouncer } from '../port/name-announcer.js';

const SHELL = '/bin/sh';
const DNS_SD = '/usr/bin/dns-sd';
const UNTIL_STDIN_CLOSES = '"$@" & child=$!; cat > /dev/null; kill "$child"';

export class DnsSdAnnouncer implements NameAnnouncer {
  private child: ChildProcess | undefined;

  announce(record: NameRecord): void {
    this.stop();
    const child = spawn(
      SHELL,
      [
        '-c',
        UNTIL_STDIN_CLOSES,
        SHELL,
        DNS_SD,
        '-P',
        LOCAL_HOST_LABEL,
        '_http._tcp',
        'local',
        String(record.port),
        LOCAL_HOST_NAME,
        record.address,
      ],
      { stdio: ['pipe', 'ignore', 'ignore'] },
    );
    child.once('error', () => {
      if (this.child === child) {
        this.child = undefined;
      }
    });
    this.child = child;
  }

  stop(): void {
    this.child?.stdin?.end();
    this.child = undefined;
  }
}
