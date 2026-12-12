import { deriveSessionKeys, type SessionKeys } from '@skiff/remote';

import type { GreetingKey } from '../model/greeting.js';
import type { RemoteKeyStore } from '../port/remote-key-store.js';

export interface KeyMatcherDeps {
  readonly keys: RemoteKeyStore;
  readonly currentInviteToken: () => string | undefined;
}

export interface KeyMatch {
  readonly keys: SessionKeys;
  readonly key: GreetingKey;
}

interface Candidate {
  readonly secret: string;
  readonly key: GreetingKey;
}

export class KeyMatcher {
  private readonly derived = new Map<string, Promise<SessionKeys>>();

  constructor(private readonly deps: KeyMatcherDeps) {}

  async match(keyId: string): Promise<KeyMatch | undefined> {
    const candidates = this.candidates();
    this.forgetOthers(candidates);
    for (const candidate of candidates) {
      const keys = await this.keysOf(candidate.secret);
      if (keys.keyId === keyId) {
        return { keys, key: candidate.key };
      }
    }
    return undefined;
  }

  private candidates(): Candidate[] {
    const token = this.deps.currentInviteToken();
    return [
      ...(token
        ? [{ secret: token, key: { kind: 'invite', token } as const }]
        : []),
      ...this.deps.keys.deviceKeys().map((device) => ({
        secret: device.key,
        key: { kind: 'device', deviceId: device.deviceId } as const,
      })),
    ];
  }

  private forgetOthers(candidates: readonly Candidate[]): void {
    const current = new Set(candidates.map((candidate) => candidate.secret));
    for (const secret of this.derived.keys()) {
      if (!current.has(secret)) {
        this.derived.delete(secret);
      }
    }
  }

  private keysOf(secret: string): Promise<SessionKeys> {
    const known = this.derived.get(secret);
    if (known) {
      return known;
    }
    const keys = deriveSessionKeys(secret);
    this.derived.set(secret, keys);
    return keys;
  }
}
