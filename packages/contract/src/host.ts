import { z } from 'zod';

import { deviceNameSchema, deviceSchema } from './device.js';
import { hostOutboxItemSchema } from './transfer.js';

const byteCount = z.number().int().nonnegative();
const duration = z.number().nonnegative();
const deviceId = z.string().optional();

export const timedFileSchema = z.object({
  name: z.string(),
  size: byteCount,
  elapsedMs: duration,
});

export const hostEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ready'),
    port: z.number().int().positive(),
    receiveDirectory: z.string(),
    hostUrl: z.string().optional(),
  }),
  z.object({
    type: z.literal('invite'),
    url: z.string(),
    address: z.string(),
    interfaceName: z.string(),
    alternatives: z.array(z.string()),
    expiresAt: z.iso.datetime(),
    localName: z.string().optional(),
    remoteUrl: z.string().optional(),
  }),
  z.object({ type: z.literal('invite-unavailable'), reason: z.string() }),
  z.object({
    type: z.literal('devices-changed'),
    devices: z.array(deviceSchema),
  }),
  z.object({
    type: z.literal('outbox-changed'),
    items: z.array(hostOutboxItemSchema),
  }),
  z.object({
    type: z.literal('upload-progress'),
    id: z.string(),
    name: z.string(),
    receivedBytes: byteCount,
    totalBytes: byteCount,
    deviceId,
  }),
  z.object({ type: z.literal('upload-ended'), id: z.string(), deviceId }),
  z.object({
    type: z.literal('files-received'),
    files: z.array(timedFileSchema),
    deviceId,
  }),
  z.object({
    type: z.literal('download-finished'),
    id: z.string(),
    name: z.string(),
    size: byteCount,
    elapsedMs: duration,
    deviceId,
  }),
  z.object({ type: z.literal('text-received'), length: byteCount, deviceId }),
  z.object({ type: z.literal('image-copied'), name: z.string(), deviceId }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);

const nonEmpty = z.string().min(1);

export const hostSessionSchema = z.object({ token: nonEmpty });

export const hostCommandSchema = z.discriminatedUnion('command', [
  z.object({
    command: z.literal('offer'),
    path: nonEmpty,
    target: nonEmpty.optional(),
  }),
  z.object({ command: z.literal('withdraw'), id: nonEmpty }),
  z.object({ command: z.literal('approve'), id: nonEmpty }),
  z.object({ command: z.literal('decline'), id: nonEmpty }),
  z.object({ command: z.literal('forget'), id: nonEmpty }),
  z.object({ command: z.literal('reveal'), name: nonEmpty }),
  z.object({
    command: z.literal('rename'),
    id: nonEmpty,
    name: deviceNameSchema,
  }),
]);

export type TimedFileDto = z.infer<typeof timedFileSchema>;
export type HostEvent = z.infer<typeof hostEventSchema>;
export type HostCommand = z.infer<typeof hostCommandSchema>;
