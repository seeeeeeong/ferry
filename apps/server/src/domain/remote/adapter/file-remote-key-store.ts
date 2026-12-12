import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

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

type SavedKeys = z.infer<typeof fileSchema>;

const isMissing = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 'ENOENT';

const readText = async (path: string): Promise<string | undefined> => {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  }
};

const parseKeys = (text: string): SavedKeys | undefined => {
  try {
    const parsed = fileSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

const readKeys = async (path: string): Promise<SavedKeys | undefined> => {
  const text = await readText(path);
  return text === undefined ? undefined : parseKeys(text);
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
    const saved = await readKeys(options.path).catch((error: unknown) => {
      options.onError(error);
      throw error;
    });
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
        await mkdir(dirname(this.options.path), {
          recursive: true,
          mode: 0o700,
        });
        await writeFile(temporary, json, { mode: 0o600 });
        await rename(temporary, this.options.path);
      })
      .catch(this.options.onError);
  }
}
