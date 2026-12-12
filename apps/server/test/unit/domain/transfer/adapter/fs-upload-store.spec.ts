import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FsUploadStore } from '../../../../../src/domain/transfer/adapter/fs-upload-store.js';
import type { UploadSession } from '../../../../../src/domain/transfer/model/upload-session.js';
import { withTempDir } from '../../../../support/fakes.js';

const HOUR = 60 * 60 * 1000;
const startedAt = new Date('2026-11-28T10:00:00.000Z');

const session = (id: string, touchedAt = startedAt): UploadSession => ({
  id,
  fingerprint: `file\u0000${id}.mov\u000011\u00001`,
  name: `${id}.mov`,
  size: 11,
  purpose: 'file',
  received: [{ start: 0, end: 5 }],
  startedAt,
  touchedAt,
});

const storeAt = (directory: string, errors: unknown[] = []) =>
  new FsUploadStore({
    directory,
    onError: (error) => {
      errors.push(error);
    },
  });

const createPart = (directory: string, id: string) =>
  writeFile(join(directory, `.skiff-${id}.part`), 'hello');

describe('FsUploadStore', () => {
  it('brings back an unfinished upload after a restart', () =>
    withTempDir(async (directory) => {
      await createPart(directory, 'a');
      const before = storeAt(directory);
      before.save(session('a'));
      await before.close();

      const after = storeAt(directory);
      await after.restore(new Date(startedAt.getTime() + 1000));

      expect(after.findByFingerprint(session('a').fingerprint)).toEqual(
        session('a'),
      );
    }));

  it('forgets what it removed', () =>
    withTempDir(async (directory) => {
      await createPart(directory, 'a');
      const before = storeAt(directory);
      before.save(session('a'));
      await before.close();
      before.remove('a');
      while ((await readdir(directory)).includes('.skiff-a.json')) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      const after = storeAt(directory);
      await after.restore(startedAt);

      expect(after.list()).toEqual([]);
    }));

  it('clears leftovers that cannot be resumed and keeps other files', () =>
    withTempDir(async (directory) => {
      await createPart(directory, 'kept');
      await createPart(directory, 'stale');
      await createPart(directory, 'orphan');
      const before = storeAt(directory);
      before.save(session('kept', new Date(startedAt.getTime() + HOUR)));
      before.save(session('stale'));
      before.save(session('lost'));
      await before.close();
      await writeFile(join(directory, '.skiff-broken.json'), '{');
      await writeFile(join(directory, '.skiff-broken.part'), 'x');
      await writeFile(join(directory, '.skiff-cut.json.tmp'), '{');
      await writeFile(join(directory, 'photo.jpg'), 'mine');

      const after = storeAt(directory);
      await after.restore(new Date(startedAt.getTime() + HOUR + 1000));

      expect(after.list().map((entry) => entry.id)).toEqual(['kept']);
      expect(
        (await readdir(directory)).toSorted((a, b) => a.localeCompare(b)),
      ).toEqual(['.skiff-kept.json', '.skiff-kept.part', 'photo.jpg']);
    }));

  it('skips a session whose part is already gone without failing', () =>
    withTempDir(async (directory) => {
      const errors: unknown[] = [];
      const store = storeAt(directory, errors);
      store.save(session('published'));

      await store.close();

      expect(errors).toEqual([]);
      expect(await readdir(directory)).toEqual([]);
    }));
});
