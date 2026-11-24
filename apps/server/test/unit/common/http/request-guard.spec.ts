import { describe, expect, it } from 'vitest';

import {
  isAllowedHost,
  isSameOrigin,
} from '../../../../src/common/http/request-guard.js';

describe('isAllowedHost', () => {
  it.each([
    '172.20.10.2:52011',
    '192.168.0.12',
    '127.0.0.1:8080',
    'localhost:8080',
    'LOCALHOST',
    '[::1]:8080',
    '[fe80::1]',
  ])('accepts the address literal %s', (host) => {
    expect(isAllowedHost(host)).toBe(true);
  });

  it.each([
    'attacker.example:52011',
    'attacker.localhost:52011',
    '127.0.0.1.nip.io',
    'mac.local',
    '',
    undefined,
  ])('rejects the name %s that DNS could rebind', (host) => {
    expect(isAllowedHost(host)).toBe(false);
  });
});

describe('isSameOrigin', () => {
  it('accepts a request without an Origin header', () => {
    expect(isSameOrigin(undefined, '172.20.10.2:52011')).toBe(true);
  });

  it('accepts an Origin that matches the Host', () => {
    expect(isSameOrigin('http://172.20.10.2:52011', '172.20.10.2:52011')).toBe(
      true,
    );
  });

  it.each([
    'http://attacker.example',
    'http://172.20.10.2:52012',
    'null',
    'not a url',
  ])('rejects the foreign Origin %s', (origin) => {
    expect(isSameOrigin(origin, '172.20.10.2:52011')).toBe(false);
  });
});
