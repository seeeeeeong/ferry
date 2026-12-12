import { describe, expect, it } from 'vitest';

import { hostIdOf } from '../src/host-path.js';

const upgrade = (path: string) =>
  new Request(`https://signal.test${path}`, {
    headers: { Upgrade: 'websocket' },
  });

describe('hostIdOf', () => {
  it('reads the host id of a WebSocket request', () => {
    expect(hostIdOf(upgrade('/hosts/wLT0sjpLqxh9n4noz0Epzg?role=host'))).toBe(
      'wLT0sjpLqxh9n4noz0Epzg',
    );
  });

  it('ignores other paths, malformed ids and plain requests', () => {
    expect(hostIdOf(upgrade('/hosts/short'))).toBeUndefined();
    expect(hostIdOf(upgrade('/other/wLT0sjpLqxh9n4noz0Epzg'))).toBeUndefined();
    expect(
      hostIdOf(new Request('https://signal.test/hosts/wLT0sjpLqxh9n4noz0Epzg')),
    ).toBeUndefined();
  });
});
