import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { FsPartStorage } from '../../../../../src/domain/transfer/adapter/fs-part-storage.js';
import { UploadOverflowError } from '../../../../../src/domain/transfer/model/transfer-errors.js';
import { chunks, withTempDir } from '../../../../support/fakes.js';

describe('FsPartStorage', () => {
  it('writes chunks at their offsets and returns their checksum', () =>
    withTempDir(async (directory) => {
      const parts = await FsPartStorage.at(directory);
      await parts.create('a');

      await parts.write({
        id: 'a',
        offset: 0,
        limit: 11,
        content: chunks('hello'),
      });
      const second = await parts.write({
        id: 'a',
        offset: 5,
        limit: 6,
        content: chunks(' wor', 'ld'),
      });
      await parts.publish('a', 'done.txt');

      expect(second).toEqual({ bytes: 6, checksum: crc32(' world') });
      expect(await readFile(join(directory, 'done.txt'), 'utf8')).toBe(
        'hello world',
      );
      expect(await readdir(directory)).toEqual(['done.txt']);
    }));

  it('stops at the limit and can roll back to an offset', () =>
    withTempDir(async (directory) => {
      const parts = await FsPartStorage.at(directory);
      await parts.create('a');
      await parts.write({
        id: 'a',
        offset: 0,
        limit: 3,
        content: chunks('abc'),
      });

      await expect(
        parts.write({ id: 'a', offset: 3, limit: 2, content: chunks('def') }),
      ).rejects.toBeInstanceOf(UploadOverflowError);
      await parts.truncate('a', 3);
      await parts.publish('a', 'a.txt');

      expect(await readFile(join(directory, 'a.txt'), 'utf8')).toBe('abc');
    }));

  it('never publishes over an existing file', () =>
    withTempDir(async (directory) => {
      await writeFile(join(directory, 'a.txt'), 'keep');
      const parts = await FsPartStorage.at(directory);
      await parts.create('a');

      expect(await parts.publish('a', 'a.txt')).toEqual({
        status: 'name-taken',
      });
      expect(await readFile(join(directory, 'a.txt'), 'utf8')).toBe('keep');
    }));

  it('clears partial files left by an earlier run', () =>
    withTempDir(async (directory) => {
      await writeFile(join(directory, '.ferry-old.part'), 'stale');
      await writeFile(join(directory, 'photo.jpg'), 'mine');

      const parts = await FsPartStorage.at(directory);
      await parts.removeLeftovers();

      expect(await readdir(directory)).toEqual(['photo.jpg']);
    }));
});
