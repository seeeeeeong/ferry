import { describe, expect, it } from 'vitest';

import { createRemoteHostStore } from '../../src/api/remote-host-store';

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();
  get length(): number {
    return this.values.size;
  }
  clear(): void {
    this.values.clear();
  }
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class BlockedStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new DOMException('blocked', 'SecurityError');
  }
  override removeItem(): void {
    throw new DOMException('blocked', 'SecurityError');
  }
  override setItem(): void {
    throw new DOMException('blocked', 'SecurityError');
  }
}

const RECORD = { hostId: 'h1', remoteKey: 'k1', deviceSecret: 'd1' };

describe('remote host store', () => {
  it('remembers the Mac this phone joined', () => {
    const store = createRemoteHostStore(new MemoryStorage());
    store.save(RECORD);

    expect(store.load()).toEqual(RECORD);
    store.forget();
    expect(store.load()).toBeUndefined();
  });

  it('ignores broken data and works without storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('skiff.remoteHost', '{"hostId":1}');

    expect(createRemoteHostStore(storage).load()).toBeUndefined();
    expect(createRemoteHostStore(undefined).load()).toBeUndefined();
  });

  it('survives storage that throws on every call', () => {
    const store = createRemoteHostStore(new BlockedStorage());

    expect(store.load()).toBeUndefined();
    expect(() => {
      store.save(RECORD);
    }).not.toThrow();
    expect(() => {
      store.forget();
    }).not.toThrow();
  });
});
