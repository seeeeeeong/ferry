import { readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { isAbandoned, type UploadSession } from '../model/upload-session.js';
import type { UploadStore } from '../port/upload-store.js';
import { MemoryUploadStore } from './memory-upload-store.js';
import {
  journalPath,
  parsePartFile,
  partPath,
  pendingJournalPath,
  syncPath,
  type PartFile,
} from './part-files.js';

export interface FsUploadStoreOptions {
  readonly directory: string;
  readonly onError: (error: unknown) => void;
}

const CHECKPOINT_DELAY_MS = 5000;

const offset = z.number().int().nonnegative();
const instant = z.iso.datetime().transform((value) => new Date(value));

const journalSchema = z.object({
  id: z.string().min(1),
  fingerprint: z.string(),
  name: z.string().min(1),
  size: offset,
  purpose: z.enum(['file', 'clipboard']),
  deviceId: z.string().optional(),
  received: z.array(z.object({ start: offset, end: offset })),
  startedAt: instant,
  touchedAt: instant,
});

const isMissing = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 'ENOENT';

export class FsUploadStore implements UploadStore {
  private readonly memory = new MemoryUploadStore();
  private readonly dirty = new Set<string>();
  private timer: NodeJS.Timeout | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(private readonly options: FsUploadStoreOptions) {}

  save(session: UploadSession): void {
    this.memory.save(session);
    this.dirty.add(session.id);
    this.schedule();
  }

  find(id: string): UploadSession | undefined {
    return this.memory.find(id);
  }

  findByFingerprint(fingerprint: string): UploadSession | undefined {
    return this.memory.findByFingerprint(fingerprint);
  }

  remove(id: string): void {
    this.memory.remove(id);
    this.dirty.delete(id);
    rm(this.journalPath(id), { force: true }).catch(this.options.onError);
  }

  list(): readonly UploadSession[] {
    return this.memory.list();
  }

  async restore(now: Date): Promise<void> {
    const files = (await readdir(this.options.directory))
      .map(parsePartFile)
      .filter((file) => file !== undefined);
    const parts = new Set(
      files.filter((file) => file.kind === 'part').map((file) => file.id),
    );
    for (const file of files.filter((entry) => entry.kind === 'journal')) {
      const session = await this.read(file.id);
      if (session && parts.has(session.id) && !isAbandoned(session, now)) {
        this.memory.save(session);
      }
    }
    await Promise.all(
      files
        .filter((file) => !this.memory.find(file.id))
        .map((file) => rm(this.pathOf(file), { force: true })),
    );
  }

  async close(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    await this.checkpoint();
  }

  private schedule(): void {
    if (this.timer) {
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.checkpoint().catch(this.options.onError);
    }, CHECKPOINT_DELAY_MS);
    this.timer.unref();
  }

  private checkpoint(): Promise<void> {
    this.writing = this.writing
      .catch(() => undefined)
      .then(() => this.writeDirty());
    return this.writing;
  }

  private async writeDirty(): Promise<void> {
    const sessions = [...this.dirty]
      .map((id) => this.memory.find(id))
      .filter((session) => session !== undefined);
    this.dirty.clear();
    await Promise.all(sessions.map((session) => this.write(session)));
  }

  private async write(session: UploadSession): Promise<void> {
    try {
      await syncPath(partPath(this.options.directory, session.id), 'r+');
    } catch (error) {
      if (isMissing(error)) {
        return;
      }
      throw error;
    }
    if (!this.memory.find(session.id)) {
      return;
    }
    const pending = pendingJournalPath(this.options.directory, session.id);
    await writeFile(pending, JSON.stringify(session));
    await rename(pending, this.journalPath(session.id));
  }

  private async read(id: string): Promise<UploadSession | undefined> {
    const text = await readFile(this.journalPath(id), 'utf8').catch(
      () => undefined,
    );
    if (text === undefined) {
      return undefined;
    }
    try {
      const session = journalSchema.safeParse(JSON.parse(text)).data;
      return session?.id === id ? session : undefined;
    } catch {
      return undefined;
    }
  }

  private journalPath(id: string): string {
    return journalPath(this.options.directory, id);
  }

  private pathOf(file: PartFile): string {
    const paths = {
      part: partPath,
      journal: journalPath,
      pending: pendingJournalPath,
    };
    return paths[file.kind](this.options.directory, file.id);
  }
}
