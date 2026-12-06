import { z } from 'zod';

import { deviceSchema } from './device.js';
import type { HostEvent } from './host.js';
import { hostOutboxItemSchema } from './transfer.js';

export const RECENT_LIMIT = 20;

const byteCount = z.number().int().nonnegative();
const instant = z.iso.datetime();
const deviceId = z.string().optional();

const inviteStateSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({
    status: z.literal('ready'),
    url: z.string(),
    address: z.string(),
    localName: z.string().optional(),
    expiresAt: instant,
  }),
  z.object({ status: z.literal('unavailable'), reason: z.string() }),
]);

export const uploadProgressSchema = z.object({
  id: z.string(),
  name: z.string(),
  receivedBytes: byteCount,
  totalBytes: byteCount,
  deviceId,
});

export const recentEntrySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('received'),
    name: z.string(),
    size: byteCount,
    elapsedMs: z.number().nonnegative(),
    deviceId,
    at: instant,
  }),
  z.object({
    kind: z.literal('sent'),
    name: z.string(),
    size: byteCount,
    elapsedMs: z.number().nonnegative(),
    deviceId,
    at: instant,
  }),
  z.object({
    kind: z.literal('text'),
    length: byteCount,
    deviceId,
    at: instant,
  }),
  z.object({
    kind: z.literal('image'),
    name: z.string(),
    deviceId,
    at: instant,
  }),
  z.object({ kind: z.literal('error'), message: z.string(), at: instant }),
]);

export const hostStateSchema = z.object({
  port: z.number().int().positive().optional(),
  receiveDirectory: z.string().optional(),
  invite: inviteStateSchema,
  devices: z.array(deviceSchema),
  outbox: z.array(hostOutboxItemSchema),
  uploads: z.array(uploadProgressSchema),
  recent: z.array(recentEntrySchema),
});

export type InviteState = z.infer<typeof inviteStateSchema>;
export type UploadProgressDto = z.infer<typeof uploadProgressSchema>;
export type RecentEntry = z.infer<typeof recentEntrySchema>;
export type HostState = z.infer<typeof hostStateSchema>;

export const initialHostState: HostState = {
  invite: { status: 'pending' },
  devices: [],
  outbox: [],
  uploads: [],
  recent: [],
};

type EventOf<T extends HostEvent['type']> = Extract<HostEvent, { type: T }>;
type Reducers = {
  [T in HostEvent['type']]: (
    state: HostState,
    event: EventOf<T>,
    at: string,
  ) => HostState;
};

const fromDevice = (id: string | undefined): { deviceId?: string } =>
  id === undefined ? {} : { deviceId: id };

const remember = (
  state: HostState,
  entries: readonly RecentEntry[],
): HostState => ({
  ...state,
  recent: [...entries, ...state.recent].slice(0, RECENT_LIMIT),
});

const REDUCERS: Reducers = {
  ready: (state, event) => ({
    ...state,
    port: event.port,
    receiveDirectory: event.receiveDirectory,
  }),
  invite: (state, event) => ({
    ...state,
    invite: {
      status: 'ready',
      url: event.url,
      address: event.address,
      expiresAt: event.expiresAt,
      ...(event.localName === undefined ? {} : { localName: event.localName }),
    },
  }),
  'invite-unavailable': (state, event) => ({
    ...state,
    invite: { status: 'unavailable', reason: event.reason },
  }),
  'devices-changed': (state, event) => ({ ...state, devices: event.devices }),
  'outbox-changed': (state, event) => ({ ...state, outbox: event.items }),
  'upload-progress': (state, event) => {
    const upload = {
      id: event.id,
      name: event.name,
      receivedBytes: event.receivedBytes,
      totalBytes: event.totalBytes,
      ...fromDevice(event.deviceId),
    };
    const known = state.uploads.some((entry) => entry.id === event.id);
    return {
      ...state,
      uploads: known
        ? state.uploads.map((entry) => (entry.id === event.id ? upload : entry))
        : [...state.uploads, upload],
    };
  },
  'upload-ended': (state, event) => ({
    ...state,
    uploads: state.uploads.filter((upload) => upload.id !== event.id),
  }),
  'files-received': (state, event, at) =>
    remember(
      state,
      event.files.map((file) => ({
        kind: 'received',
        ...file,
        ...fromDevice(event.deviceId),
        at,
      })),
    ),
  'download-finished': (state, event, at) =>
    remember(state, [
      {
        kind: 'sent',
        name: event.name,
        size: event.size,
        elapsedMs: event.elapsedMs,
        ...fromDevice(event.deviceId),
        at,
      },
    ]),
  'text-received': (state, event, at) =>
    remember(state, [
      { kind: 'text', length: event.length, ...fromDevice(event.deviceId), at },
    ]),
  'image-copied': (state, event, at) =>
    remember(state, [
      { kind: 'image', name: event.name, ...fromDevice(event.deviceId), at },
    ]),
  error: (state, event, at) =>
    remember(state, [{ kind: 'error', message: event.message, at }]),
};

export const reduceHostState = (
  state: HostState,
  event: HostEvent,
  at: string,
): HostState =>
  (
    REDUCERS[event.type] as (
      state: HostState,
      event: HostEvent,
      at: string,
    ) => HostState
  )(state, event, at);
