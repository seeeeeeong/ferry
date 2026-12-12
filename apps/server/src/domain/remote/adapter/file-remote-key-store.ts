import { readFile, rename, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import type { RemoteDeviceKey } from '../model/remote-key.js';
import { MemoryRemoteKeyStore } from './memory-remote-key-store.js';

const fileSchema = z.object({
  hostSecret: z.string().min(1),
  devices: z.array(z.object({ deviceId: z.string(), key: z.string() })),
});

export interface FileRemoteKeyStoreOptions {
  readonly path: string;
  readonly generate: () => string;
  readonly onError: (error: unknown) => void;
}

const readKeys = async (
  path: string,
): Promise<z.infer<typeof fileSchema> | undefined> => {
  try {
    return fileSchema.parse(JSON.parse(await readFile(path, 'utf8')));
  } catch {
    return undefined;
  }
};

export class FileRemoteKeyStore extends MemoryRemoteKeyStore {
  private writing: Promise<void> = Promise.resolve();

  private constructor(
    secret: string,
    private readonly options: FileRemoteKeyStoreOptions,
  ) {
    super(secret);
  }

  static async open(
    options: FileRemoteKeyStoreOptions,
  ): Promise<FileRemoteKeyStore> {
    const saved = await readKeys(options.path);
    const store = new FileRemoteKeyStore(
      saved?.hostSecret ?? options.generate(),
      options,
    );
    store.keys = saved?.devices ?? [];
    if (!saved) {
      store.persist();
    }
    return store;
  }

  override save(key: RemoteDeviceKey): void {
    super.save(key);
    this.persist();
  }

  override remove(deviceId: string): void {
    super.remove(deviceId);
    this.persist();
  }

  flush(): Promise<void> {
    return this.writing;
  }

  private persist(): void {
    const json = JSON.stringify({
      hostSecret: this.hostSecret(),
      devices: this.deviceKeys(),
    });
    const temporary = `${this.options.path}.tmp`;
    this.writing = this.writing
      .then(async () => {
        await writeFile(temporary, json, { mode: 0o600 });
        await rename(temporary, this.options.path);
      })
      .catch(this.options.onError);
  }
}
