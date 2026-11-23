import { z } from 'zod';

export const TEXT_MAX_LENGTH = 1_000_000;

export const textMessageSchema = z.object({
  text: z.string().min(1).max(TEXT_MAX_LENGTH),
});

export type TextMessageDto = z.infer<typeof textMessageSchema>;
