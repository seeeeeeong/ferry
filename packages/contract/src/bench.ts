import { z } from 'zod';

export const benchResultSchema = z.object({
  bytes: z.number().int().nonnegative(),
  elapsedMs: z.number().nonnegative(),
});

export type BenchResultDto = z.infer<typeof benchResultSchema>;
