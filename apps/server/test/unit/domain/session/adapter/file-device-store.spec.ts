import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FileDeviceStore } from '../../../../../src/domain/session/adapter/file-device-store.js';
import type { Device } from '../../../../../src/domain/session/model/session.js';
import { withTempDir } from '../../../../support/fakes.js';

const device: Device = {
  id: 'd1',
  secretHash: 'abc',
  name: 'iPhone',
  kind: 'iphone',
  createdAt: new Date('2026-12-01T00:00:00Z'),
  lastSeenAt: new Date('2026-12-06T00:00:00Z'),
};

const fail = (error: unknown): never => {
  throw error;
};

describe('FileDeviceStore', () => {
  it('keeps devices across a restart without the cookie secret', async () => {
    await withTempDir(async (directory) => {
      const path = join(directory, 'state', 'devices.json');
      const first = await FileDeviceStore.open({ path, onError: fail });

      first.save(device);
      await first.close();
      const second = await FileDeviceStore.open({ path, onError: fail });

      expect(second.list()).toEqual([device]);
      expect(second.findBySecretHash('abc')?.id).toBe('d1');
      expect(await readFile(path, 'utf8')).toContain('"secretHash": "abc"');
    });
  });

  it('starts empty from a missing or damaged file', async () => {
    await withTempDir(async (directory) => {
      const missing = await FileDeviceStore.open({
        path: join(directory, 'none.json'),
        onError: fail,
      });
      await mkdir(join(directory, 'bad'));
      await writeFile(join(directory, 'bad', 'devices.json'), '{oops');
      const damaged = await FileDeviceStore.open({
        path: join(directory, 'bad', 'devices.json'),
        onError: fail,
      });

      expect(missing.list()).toEqual([]);
      expect(damaged.list()).toEqual([]);
    });
  });

  it('writes a removal too', async () => {
    await withTempDir(async (directory) => {
      const path = join(directory, 'devices.json');
      const store = await FileDeviceStore.open({ path, onError: fail });
      store.save(device);

      expect(store.remove('d1')).toBe(true);
      expect(store.remove('d1')).toBe(false);
      await store.close();

      const reopened = await FileDeviceStore.open({ path, onError: fail });
      expect(reopened.list()).toEqual([]);
    });
  });
});
