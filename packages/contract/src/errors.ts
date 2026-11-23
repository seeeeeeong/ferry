import { z } from 'zod';

export const errorSchema = z.object({
  message: z.string(),
});

export type ErrorDto = z.infer<typeof errorSchema>;
