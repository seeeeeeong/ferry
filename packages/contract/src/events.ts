import { z } from 'zod';

import { outboxItemSchema, receivedFileSchema } from './transfer.js';

export const serverEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('outbox-changed'),
    items: z.array(outboxItemSchema),
  }),
  z.object({
    type: z.literal('files-received'),
    files: z.array(receivedFileSchema),
  }),
  z.object({
    type: z.literal('text-received'),
    length: z.number().int().nonnegative(),
  }),
]);

export type ServerEvent = z.infer<typeof serverEventSchema>;
