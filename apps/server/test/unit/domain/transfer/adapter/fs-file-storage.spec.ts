import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FsFileStorage } from '../../../../../src/domain/transfer/adapter/fs-file-storage.js';
import { chunks, withTempDir } from '../../../../support/fakes.js';

async function* failingAfter(text: string): AsyncIterable<Uint8Array> {
  yield new TextEncoder().encode(text);
  throw new Error('connection reset');
}

describe('FsFileStorage', () => {
  it('streams content into a new file and counts its bytes', () =>
    withTempDir(async (directory) => {
      const storage = await FsFileStorage.at(join(directory, 'inbox'));

      const result = await storage.createNew('a.txt', chunks('he', 'llo'));

      expect(result).toEqual({ status: 'saved', size: 5 });
      expect(await readFile(join(directory, 'inbox', 'a.txt'), 'utf8')).toBe(
        'hello',
      );
    }));

  it('never overwrites an existing file', () =>
    withTempDir(async (directory) => {
      await writeFile(join(directory, 'a.txt'), 'keep');
      const storage = await FsFileStorage.at(directory);

      expect(await storage.createNew('a.txt', chunks('new'))).toEqual({
        status: 'name-taken',
      });
      expect(await readFile(join(directory, 'a.txt'), 'utf8')).toBe('keep');
    }));

  it('removes a half-written file when the upload breaks', () =>
    withTempDir(async (directory) => {
      const storage = await FsFileStorage.at(directory);

      await expect(
        storage.createNew('broken.bin', failingAfter('partial')),
      ).rejects.toThrow('connection reset');
      expect(await readdir(directory)).toEqual([]);
    }));
});
