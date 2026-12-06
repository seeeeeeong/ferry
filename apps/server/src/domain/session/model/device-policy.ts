import type { Device, DeviceKind } from './session.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_AFTER_MS = 90 * DAY_MS;

interface AgentRule {
  readonly pattern: RegExp;
  readonly kind: DeviceKind;
  readonly name: string;
}

const AGENT_RULES: readonly AgentRule[] = [
  { pattern: /iPhone|iPod/, kind: 'iphone', name: 'iPhone' },
  { pattern: /iPad/, kind: 'ipad', name: 'iPad' },
  {
    pattern: /Android.*Mobile/,
    kind: 'android-phone',
    name: 'Android phone',
  },
  { pattern: /Android/, kind: 'android-tablet', name: 'Android tablet' },
  { pattern: /Macintosh/, kind: 'other', name: 'Mac' },
  { pattern: /Windows/, kind: 'other', name: 'Windows PC' },
];

export interface AgentDescription {
  readonly kind: DeviceKind;
  readonly name: string;
}

export const describeAgent = (
  userAgent: string | undefined,
): AgentDescription => {
  const rule = AGENT_RULES.find(({ pattern }) => pattern.test(userAgent ?? ''));
  return rule ?? { kind: 'other', name: 'Browser' };
};

export const uniqueName = (base: string, taken: readonly string[]): string => {
  const used = new Set(taken);
  if (!used.has(base)) {
    return base;
  }
  let number = 2;
  while (used.has(`${base} ${number}`)) {
    number++;
  }
  return `${base} ${number}`;
};

export const isDeviceStale = (device: Device, now: Date): boolean =>
  now.getTime() - device.lastSeenAt.getTime() >= STALE_AFTER_MS;
