import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FileRemoteKeyStore } from '../../../../../src/domain/remote/adapter/file-remote-key-store.js';
import { withTempDir } from '../../../../support/fakes.js';

const open = (path: string) =>
  FileRemoteKeyStore.open({
    path,
    generate: () => 'new-secret',
    onError: () => undefined,
  });

describe('FileRemoteKeyStore', () => {
  it('creates a host secret once and keeps it across restarts', async () => {
    await withTempDir(async (dir) => {
      const path = join(dir, 'remote.json');
      const first = await open(path);
      first.save({ deviceId: 'd1', key: 'k1' });
      await first.flush();

      const second = await open(path);

      expect(second.hostSecret()).toBe('new-secret');
      expect(second.deviceKeys()).toEqual([{ deviceId: 'd1', key: 'k1' }]);
      expect((await stat(path)).mode & 0o777).toBe(0o600);
    });
  });

  it('starts over when the file is unreadable', async () => {
    await withTempDir(async (dir) => {
      const path = join(dir, 'remote.json');
      await writeFile(path, 'not json');

      const store = await open(path);
      await store.flush();

      expect(store.deviceKeys()).toEqual([]);
      expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({
        hostSecret: 'new-secret',
        devices: [],
      });
    });
  });

  it('creates the missing state folder on first run', async () => {
    await withTempDir(async (dir) => {
      const path = join(dir, 'missing', 'state', 'remote.json');

      const store = await open(path);
      await store.flush();

      expect((await stat(path)).mode & 0o777).toBe(0o600);
    });
  });

  it('refuses to start over when the file cannot be read', async () => {
    await withTempDir(async (dir) => {
      const path = join(dir, 'remote.json');
      await mkdir(path);
      const errors: unknown[] = [];

      await expect(
        FileRemoteKeyStore.open({
          path,
          generate: () => 'new-secret',
          onError: (error) => errors.push(error),
        }),
      ).rejects.toMatchObject({ code: 'EISDIR' });

      expect(errors).toHaveLength(1);
      expect((await stat(path)).isDirectory()).toBe(true);
    });
  });
});
