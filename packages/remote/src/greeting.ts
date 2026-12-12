import { z } from 'zod';

const secret = z.string().min(1).max(128);

export const helloSchema = z.object({
  userAgent: z.string().max(512),
  deviceSecret: secret.optional(),
});

export const credentialsSchema = z.object({
  remoteKey: secret,
  deviceSecret: secret,
});

export const welcomeSchema = z.object({
  credentials: credentialsSchema.optional(),
});

export type Hello = z.infer<typeof helloSchema>;
export type Credentials = z.infer<typeof credentialsSchema>;
export type Welcome = z.infer<typeof welcomeSchema>;
