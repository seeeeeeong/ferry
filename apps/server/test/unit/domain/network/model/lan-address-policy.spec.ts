import { describe, expect, it } from 'vitest';

import {
  interfaceKind,
  pickShareAddress,
} from '../../../../../src/domain/network/model/lan-address-policy.js';
import { lan } from '../../../../support/fakes.js';

describe('interfaceKind', () => {
  it.each([
    ['en0', 'lan'],
    ['lo0', 'loopback'],
    ['utun2', 'vpn'],
    ['bridge100', 'virtual'],
    ['awdl0', 'virtual'],
  ])('classifies %s as %s', (name, kind) => {
    expect(interfaceKind(name)).toBe(kind);
  });
});

describe('pickShareAddress', () => {
  it('prefers the iPhone hotspot over other private networks', () => {
    const picked = pickShareAddress([
      lan('en5', '192.168.0.12'),
      lan('en0', '172.20.10.3'),
    ]);

    expect(picked?.address).toBe('172.20.10.3');
    expect(picked?.alternatives.map((a) => a.address)).toEqual([
      '192.168.0.12',
    ]);
  });

  it('ranks 192.168 above 10 and 172.16', () => {
    const picked = pickShareAddress([
      lan('en1', '172.17.0.2'),
      lan('en2', '10.13.24.107'),
      lan('en0', '192.168.1.5'),
    ]);

    expect(picked?.address).toBe('192.168.1.5');
  });

  it('skips Tailscale, link-local, loopback and IPv6 addresses', () => {
    const picked = pickShareAddress([
      lan('utun2', '10.0.0.5'),
      lan('en7', '100.83.239.40'),
      lan('en8', '169.254.10.1'),
      { name: 'lo0', address: '127.0.0.1', family: 'IPv4', internal: true },
      { name: 'en0', address: 'fe80::1', family: 'IPv6', internal: false },
      lan('en0', '10.13.24.107'),
    ]);

    expect(picked).toEqual({
      address: '10.13.24.107',
      interfaceName: 'en0',
      alternatives: [],
    });
  });

  it('returns nothing when no shareable network exists', () => {
    expect(pickShareAddress([lan('utun0', '100.64.0.1')])).toBeUndefined();
  });
});
