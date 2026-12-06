import { z } from 'zod';

export const outboxItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number().int().nonnegative(),
  offeredAt: z.iso.datetime(),
});

export const hostOutboxItemSchema = outboxItemSchema.extend({
  target: z.string().optional(),
  receivedBy: z.array(z.string()),
});

export const outboxSchema = z.object({
  items: z.array(outboxItemSchema),
});

export const receivedFileSchema = z.object({
  name: z.string(),
  size: z.number().int().nonnegative(),
});

export const uploadResultSchema = z.object({
  saved: z.array(receivedFileSchema),
});

export const receiveFolderSchema = z.object({
  name: z.string(),
});

export type OutboxItemDto = z.infer<typeof outboxItemSchema>;
export type HostOutboxItemDto = z.infer<typeof hostOutboxItemSchema>;
export type OutboxDto = z.infer<typeof outboxSchema>;
export type ReceivedFileDto = z.infer<typeof receivedFileSchema>;
export type UploadResultDto = z.infer<typeof uploadResultSchema>;
export type ReceiveFolderDto = z.infer<typeof receiveFolderSchema>;
