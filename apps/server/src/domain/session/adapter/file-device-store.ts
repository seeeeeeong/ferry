import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { z } from 'zod';

import type { Device } from '../model/session.js';
import type { DeviceStore } from '../port/device-store.js';
import { MemoryDeviceStore } from './memory-device-store.js';

export interface FileDeviceStoreOptions {
  readonly path: string;
  readonly onError: (error: unknown) => void;
}

const instant = z.iso.datetime().transform((value) => new Date(value));

const fileSchema = z.object({
  version: z.literal(1),
  devices: z.array(
    z.object({
      id: z.string().min(1),
      secretHash: z.string().min(1),
      name: z.string().min(1),
      kind: z.enum([
        'iphone',
        'ipad',
        'android-phone',
        'android-tablet',
        'other',
      ]),
      createdAt: instant,
      lastSeenAt: instant,
    }),
  ),
});

const isMissing = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 'ENOENT';

const readDevices = async (path: string): Promise<readonly Device[]> => {
  try {
    const parsed = fileSchema.safeParse(
      JSON.parse(await readFile(path, 'utf8')),
    );
    return parsed.success ? parsed.data.devices : [];
  } catch (error) {
    if (isMissing(error) || error instanceof SyntaxError) {
      return [];
    }
    throw error;
  }
};

const serialize = (devices: readonly Device[]): string =>
  `${JSON.stringify(
    {
      version: 1,
      devices: devices.map((device) => ({
        ...device,
        createdAt: device.createdAt.toISOString(),
        lastSeenAt: device.lastSeenAt.toISOString(),
      })),
    },
    undefined,
    2,
  )}\n`;

export class FileDeviceStore implements DeviceStore {
  private writing: Promise<void> = Promise.resolve();
  private queued = false;

  private constructor(
    private readonly options: FileDeviceStoreOptions,
    private readonly memory: MemoryDeviceStore,
  ) {}

  static async open(options: FileDeviceStoreOptions): Promise<FileDeviceStore> {
    const devices = await readDevices(options.path);
    return new FileDeviceStore(options, new MemoryDeviceStore(devices));
  }

  list(): readonly Device[] {
    return this.memory.list();
  }

  find(id: string): Device | undefined {
    return this.memory.find(id);
  }

  findBySecretHash(secretHash: string): Device | undefined {
    return this.memory.findBySecretHash(secretHash);
  }

  save(device: Device): void {
    this.memory.save(device);
    this.persist();
  }

  remove(id: string): boolean {
    const removed = this.memory.remove(id);
    if (removed) {
      this.persist();
    }
    return removed;
  }

  async close(): Promise<void> {
    await this.writing;
  }

  private persist(): void {
    if (this.queued) {
      return;
    }
    this.queued = true;
    this.writing = this.writing
      .then(() => {
        this.queued = false;
        return this.write();
      })
      .catch(this.options.onError);
  }

  private async write(): Promise<void> {
    const pending = `${this.options.path}.tmp`;
    await mkdir(dirname(this.options.path), { recursive: true, mode: 0o700 });
    await writeFile(pending, serialize(this.memory.list()), { mode: 0o600 });
    await rename(pending, this.options.path);
  }
}
