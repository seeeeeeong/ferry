import {
  initialHostState,
  type DeviceDto,
  type HostState,
  type RecentEntry,
} from '@ferry/contract';

export const HOST_STEPS = [
  'waiting',
  'connected',
  'approval',
  'receiving',
  'done',
] as const;

export type HostStep = (typeof HOST_STEPS)[number];

export interface HostOptions {
  readonly step: HostStep;
  readonly extraDevices: number;
  readonly longNames: boolean;
  readonly duplicate: boolean;
}

const MINUTE = 60_000;
const ago = (ms: number): string => new Date(Date.now() - ms).toISOString();

const device = (
  patch: Partial<DeviceDto> & Pick<DeviceDto, 'id'>,
): DeviceDto => ({
  name: patch.id,
  kind: 'iphone',
  state: 'offline',
  lastSeenAt: ago(2 * 60 * MINUTE),
  ...patch,
});

const baseDevices = (options: HostOptions): DeviceDto[] => {
  const online = options.step !== 'waiting';
  const iphone = device({
    id: 'iphone',
    name: options.longNames
      ? "Alexandra Whitfield's iPhone 15 Pro Max"
      : 'iPhone',
    state: online ? 'online' : 'offline',
    lastSeenAt: ago(online ? 0 : 3 * MINUTE),
  });
  const galaxy = device({
    id: 'galaxy',
    name: options.longNames ? 'Galaxy S24 Ultra (work)' : 'Android phone',
    kind: 'android-phone',
    lastSeenAt: ago(26 * 60 * MINUTE),
  });
  const extra = Array.from({ length: options.extraDevices }, (_, index) =>
    device({
      id: `extra-${String(index)}`,
      name: `iPad ${String(index + 1)}`,
      kind: 'ipad',
      state: index % 2 === 0 ? 'online' : 'offline',
    }),
  );
  const twin = options.duplicate
    ? [
        device({
          id: 'galaxy-2',
          name: 'Android phone 2',
          kind: 'android-phone',
          state: 'online',
          lastSeenAt: ago(0),
        }),
      ]
    : [];
  return [iphone, galaxy, ...twin, ...extra];
};

const pending = (): DeviceDto =>
  device({
    id: 'tablet',
    name: 'Android tablet',
    kind: 'android-tablet',
    state: 'pending',
    code: '4821',
    lastSeenAt: ago(0),
  });

const history: RecentEntry[] = [
  {
    kind: 'received',
    name: 'IMG_1980.HEIC',
    size: 2_800_000,
    elapsedMs: 900,
    deviceId: 'iphone',
    at: ago(120 * MINUTE),
  },
  {
    kind: 'sent',
    name: 'Quote.pdf',
    size: 2_400_000,
    elapsedMs: 300,
    deviceId: 'iphone',
    at: ago(26 * 60 * MINUTE),
  },
  { kind: 'text', length: 18, deviceId: 'iphone', at: ago(27 * 60 * MINUTE) },
];

const justReceived: RecentEntry[] = [
  {
    kind: 'received',
    name: 'IMG_2041.HEIC',
    size: 3_100_000,
    elapsedMs: 1200,
    deviceId: 'iphone',
    at: ago(2000),
  },
  {
    kind: 'received',
    name: 'Jeju-sunset.mov',
    size: 1_200_000_000,
    elapsedMs: 32_000,
    deviceId: 'iphone',
    at: ago(1000),
  },
];

export const receivingUploads = (progress: number) => [
  {
    id: 'u-heic',
    name: 'IMG_2041.HEIC',
    receivedBytes: 3_100_000,
    totalBytes: 3_100_000,
    deviceId: 'iphone',
  },
  {
    id: 'u-mov',
    name: 'Jeju-sunset.mov',
    receivedBytes: Math.round(1_200_000_000 * progress),
    totalBytes: 1_200_000_000,
    deviceId: 'iphone',
  },
];

export const hostScenario = (options: HostOptions): HostState => {
  const devices = baseDevices(options);
  const state: HostState = {
    ...initialHostState,
    port: 80,
    receiveDirectory: '/Users/sam/Downloads',
    invite: {
      status: 'ready',
      url: 'http://192.168.35.163/join?t=demo',
      address: '192.168.35.163',
      localName: 'ferry.local',
      expiresAt: ago(-10 * MINUTE),
    },
    devices,
    recent: options.step === 'waiting' ? [] : history,
  };
  switch (options.step) {
    case 'approval':
      return { ...state, devices: [...devices, pending()] };
    case 'receiving':
      return { ...state, uploads: receivingUploads(0.26) };
    case 'done':
      return {
        ...state,
        recent: [...justReceived.toReversed(), ...history],
        outbox: [
          {
            id: 'o1',
            name: 'Quote.pdf',
            size: 2_400_000,
            offeredAt: ago(30_000),
            target: 'iphone',
            receivedBy: [],
          },
        ],
      };
    default:
      return state;
  }
};
