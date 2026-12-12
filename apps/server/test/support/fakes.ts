import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Clipboard } from '../../src/domain/clipboard/port/clipboard.js';
import type { InviteView } from '../../src/domain/invite/model/invite-view.js';
import type { InvitePresenter } from '../../src/domain/invite/port/invite-presenter.js';
import type { NameRecord } from '../../src/domain/network/model/local-name.js';
import type { NetworkInterface } from '../../src/domain/network/model/network-interface.js';
import type { InterfaceSource } from '../../src/domain/network/port/interface-source.js';
import type { NameAnnouncer } from '../../src/domain/network/port/name-announcer.js';
import type { Secrets } from '../../src/domain/session/port/secrets.js';

export class ManualClock {
  constructor(private current: Date = new Date('2026-11-23T12:00:00Z')) {}

  now(): Date {
    return this.current;
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

export class SequenceSecrets implements Secrets {
  private count = 0;

  private ids = 0;

  generate(): string {
    this.count++;
    return `secret-${this.count}`;
  }

  newId(): string {
    this.ids++;
    return `device-${this.ids}`;
  }

  digest(secret: string): string {
    return `hash(${secret})`;
  }

  confirmationCode(): string {
    return '4821';
  }

  matches(expected: string, actual: string): boolean {
    return expected === actual;
  }
}

export class MemoryClipboard implements Clipboard {
  image: string | undefined;

  constructor(public text = '') {}

  async writeImage(path: string): Promise<void> {
    this.image = path;
  }

  async read(): Promise<string> {
    return this.text;
  }

  async write(text: string): Promise<void> {
    this.text = text;
  }
}

export class RecordingPresenter implements InvitePresenter {
  readonly shown: InviteView[] = [];
  readonly unavailable: string[] = [];

  async show(view: InviteView): Promise<void> {
    this.shown.push(view);
  }

  async showUnavailable(reason: string): Promise<void> {
    this.unavailable.push(reason);
  }
}

export class RecordingAnnouncer implements NameAnnouncer {
  readonly calls: string[] = [];

  announce(record: NameRecord): void {
    this.calls.push(`${record.address}:${String(record.port)}`);
  }

  stop(): void {
    this.calls.push('stop');
  }
}

export class StaticInterfaces implements InterfaceSource {
  constructor(public interfaces: NetworkInterface[]) {}

  list(): readonly NetworkInterface[] {
    return this.interfaces;
  }
}

export const lan = (name: string, address: string): NetworkInterface => ({
  name,
  address,
  family: 'IPv4',
  internal: false,
});

export const withTempDir = async <T>(
  run: (directory: string) => Promise<T>,
): Promise<T> => {
  const directory = await mkdtemp(join(tmpdir(), 'skiff-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};

export async function* chunks(...parts: string[]): AsyncIterable<Uint8Array> {
  for (const part of parts) {
    yield new TextEncoder().encode(part);
  }
}
