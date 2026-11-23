import type { NetworkInterface, ShareAddress } from './network-interface.js';

type InterfaceKind = 'lan' | 'loopback' | 'virtual' | 'vpn';

interface Ipv4Range {
  readonly start: number;
  readonly end: number;
}

const KIND_PREFIXES: readonly (readonly [InterfaceKind, readonly string[]])[] =
  [
    ['loopback', ['lo']],
    [
      'virtual',
      [
        'docker',
        'br-',
        'veth',
        'virbr',
        'vmnet',
        'vboxnet',
        'bridge',
        'awdl',
        'llw',
        'anpi',
        'gif',
        'stf',
      ],
    ],
    ['vpn', ['utun', 'tun', 'tap', 'wg', 'ppp', 'ipsec', 'zt', 'tailscale']],
  ];

const parseIpv4 = (address: string): number | undefined => {
  const octets = address.split('.').map(Number);
  const valid =
    octets.length === 4 &&
    octets.every(
      (octet) => Number.isInteger(octet) && octet >= 0 && octet <= 255,
    );
  return valid
    ? octets.reduce((value, octet) => value * 256 + octet, 0)
    : undefined;
};

const ipv4Range = (base: string, prefixLength: number): Ipv4Range => {
  const start = parseIpv4(base) ?? 0;
  return { start, end: start + 2 ** (32 - prefixLength) };
};

const inRange = (address: number, range: Ipv4Range): boolean =>
  address >= range.start && address < range.end;

const LINK_LOCAL = ipv4Range('169.254.0.0', 16);
const CARRIER_NAT = ipv4Range('100.64.0.0', 10);

const SCORED_RANGES: readonly (readonly [Ipv4Range, number])[] = [
  [ipv4Range('172.20.10.0', 28), 60],
  [ipv4Range('192.168.0.0', 16), 50],
  [ipv4Range('10.0.0.0', 8), 40],
  [ipv4Range('172.16.0.0', 12), 30],
];
const UNLISTED_SCORE = 10;

export const interfaceKind = (name: string): InterfaceKind => {
  const lower = name.toLowerCase();
  const match = KIND_PREFIXES.find(([, prefixes]) =>
    prefixes.some((prefix) => lower.startsWith(prefix)),
  );
  return match ? match[0] : 'lan';
};

const addressScore = (address: number): number =>
  SCORED_RANGES.find(([range]) => inRange(address, range))?.[1] ??
  UNLISTED_SCORE;

interface Candidate {
  readonly networkInterface: NetworkInterface;
  readonly score: number;
}

const toCandidate = (
  networkInterface: NetworkInterface,
): Candidate | undefined => {
  const address = parseIpv4(networkInterface.address);
  const shareable =
    address !== undefined &&
    networkInterface.family === 'IPv4' &&
    !networkInterface.internal &&
    interfaceKind(networkInterface.name) === 'lan' &&
    !inRange(address, LINK_LOCAL) &&
    !inRange(address, CARRIER_NAT);
  return shareable
    ? { networkInterface, score: addressScore(address) }
    : undefined;
};

export const pickShareAddress = (
  interfaces: readonly NetworkInterface[],
): ShareAddress | undefined => {
  const ranked = interfaces
    .map(toCandidate)
    .filter((candidate) => candidate !== undefined)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.networkInterface.name.localeCompare(b.networkInterface.name),
    )
    .map((candidate) => candidate.networkInterface);
  const [best, ...alternatives] = ranked;
  return best
    ? { address: best.address, interfaceName: best.name, alternatives }
    : undefined;
};
