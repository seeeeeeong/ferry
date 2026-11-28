import { mkdir, open, readdir, rename, rm, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { crc32 } from 'node:zlib';

import { UploadOverflowError } from '../model/transfer-errors.js';
import type {
  ChunkWrite,
  PartStorage,
  PublishResult,
  WrittenChunk,
} from '../port/part-storage.js';

const PART_PREFIX = '.ferry-';
const PART_SUFFIX = '.part';

const syncPath = async (path: string, flags: string): Promise<void> => {
  const handle = await open(path, flags);
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
};

const isErrorCode = (error: unknown, code: string): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === code;

export class FsPartStorage implements PartStorage {
  private constructor(private readonly directory: string) {}

  static async at(directory: string): Promise<FsPartStorage> {
    await mkdir(directory, { recursive: true });
    return new FsPartStorage(directory);
  }

  async removeLeftovers(): Promise<void> {
    const leftovers = (await readdir(this.directory)).filter(
      (name) => name.startsWith(PART_PREFIX) && name.endsWith(PART_SUFFIX),
    );
    await Promise.all(
      leftovers.map((name) => rm(join(this.directory, name), { force: true })),
    );
  }

  async create(id: string): Promise<void> {
    await (await open(this.partPath(id), 'w')).close();
  }

  async write(chunk: ChunkWrite): Promise<WrittenChunk> {
    const handle = await open(this.partPath(chunk.id), 'r+');
    let bytes = 0;
    let checksum = 0;
    await pipeline(
      chunk.content,
      async function* (source: AsyncIterable<Uint8Array>) {
        for await (const part of source) {
          bytes += part.byteLength;
          if (bytes > chunk.limit) {
            throw new UploadOverflowError(chunk.offset);
          }
          checksum = crc32(part, checksum);
          yield part;
        }
      },
      handle.createWriteStream({ start: chunk.offset }),
    );
    return { bytes, checksum };
  }

  async publish(id: string, name: string): Promise<PublishResult> {
    await syncPath(this.partPath(id), 'r+');
    const target = join(this.directory, name);
    const placeholder = await open(target, 'wx').catch((error: unknown) => {
      if (isErrorCode(error, 'EEXIST')) {
        return undefined;
      }
      throw error;
    });
    if (!placeholder) {
      return { status: 'name-taken' };
    }
    await placeholder.close();
    await rename(this.partPath(id), target);
    await syncPath(this.directory, 'r');
    return { status: 'published', path: target };
  }

  async remove(id: string): Promise<void> {
    await rm(this.partPath(id), { force: true });
  }

  async availableBytes(): Promise<number> {
    const stats = await statfs(this.directory);
    return stats.bavail * stats.bsize;
  }

  private partPath(id: string): string {
    return join(this.directory, `${PART_PREFIX}${id}${PART_SUFFIX}`);
  }
}
