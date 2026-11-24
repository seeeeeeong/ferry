import { z } from 'zod';

import { outboxItemSchema } from './transfer.js';

const byteCount = z.number().int().nonnegative();
const duration = z.number().nonnegative();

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
  }),
  z.object({
    type: z.literal('invite'),
    url: z.string(),
    address: z.string(),
    interfaceName: z.string(),
    alternatives: z.array(z.string()),
    expiresAt: z.iso.datetime(),
  }),
  z.object({ type: z.literal('invite-unavailable'), reason: z.string() }),
  z.object({
    type: z.literal('outbox-changed'),
    items: z.array(outboxItemSchema),
  }),
  z.object({
    type: z.literal('upload-progress'),
    id: z.string(),
    name: z.string(),
    receivedBytes: byteCount,
    totalBytes: byteCount,
  }),
  z.object({ type: z.literal('upload-ended'), id: z.string() }),
  z.object({
    type: z.literal('files-received'),
    files: z.array(timedFileSchema),
  }),
  z.object({
    type: z.literal('download-finished'),
    id: z.string(),
    name: z.string(),
    size: byteCount,
    elapsedMs: duration,
  }),
  z.object({ type: z.literal('text-received'), length: byteCount }),
  z.object({ type: z.literal('image-copied'), name: z.string() }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);

export const hostCommandSchema = z.discriminatedUnion('command', [
  z.object({ command: z.literal('offer'), path: z.string().min(1) }),
  z.object({ command: z.literal('withdraw'), id: z.string().min(1) }),
]);

export type TimedFileDto = z.infer<typeof timedFileSchema>;
export type HostEvent = z.infer<typeof hostEventSchema>;
export type HostCommand = z.infer<typeof hostCommandSchema>;
