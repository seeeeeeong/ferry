import { mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { CreateFileResult, FileStorage } from '../port/file-storage.js';

const isErrorCode = (error: unknown, code: string): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === code;

export class FsFileStorage implements FileStorage {
  private constructor(private readonly directory: string) {}

  static async at(directory: string): Promise<FsFileStorage> {
    await mkdir(directory, { recursive: true });
    return new FsFileStorage(directory);
  }

  async createNew(
    name: string,
    content: AsyncIterable<Uint8Array>,
  ): Promise<CreateFileResult> {
    const target = join(this.directory, name);
    const handle = await open(target, 'wx').catch((error: unknown) => {
      if (isErrorCode(error, 'EEXIST')) {
        return undefined;
      }
      throw error;
    });
    if (!handle) {
      return { status: 'name-taken' };
    }
    let size = 0;
    try {
      await pipeline(
        content,
        async function* (source: AsyncIterable<Uint8Array>) {
          for await (const chunk of source) {
            size += chunk.byteLength;
            yield chunk;
          }
        },
        handle.createWriteStream(),
      );
      return { status: 'saved', size };
    } catch (error) {
      await rm(target, { force: true });
      throw error;
    }
  }
}
