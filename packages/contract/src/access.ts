import { z } from 'zod';

export const accessStateSchema = z.object({
  state: z.enum(['approved', 'pending', 'declined', 'none']),
  code: z.string().optional(),
});

export const helloSchema = z.object({
  macName: z.string(),
  deviceName: z.string(),
  localUrl: z.string().optional(),
});

export const handoffSchema = z.object({
  url: z.string(),
});

export type AccessStateDto = z.infer<typeof accessStateSchema>;
export type HelloDto = z.infer<typeof helloSchema>;
export type HandoffDto = z.infer<typeof handoffSchema>;
