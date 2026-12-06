import { z } from 'zod';

export const DEVICE_NAME_MAX_LENGTH = 40;

export const deviceKindSchema = z.enum([
  'iphone',
  'ipad',
  'android-phone',
  'android-tablet',
  'other',
]);

export const deviceStateSchema = z.enum(['online', 'offline', 'pending']);

export const deviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: deviceKindSchema,
  state: deviceStateSchema,
  lastSeenAt: z.iso.datetime(),
  code: z.string().optional(),
});

export const deviceNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(DEVICE_NAME_MAX_LENGTH);

export type DeviceKind = z.infer<typeof deviceKindSchema>;
export type DeviceState = z.infer<typeof deviceStateSchema>;
export type DeviceDto = z.infer<typeof deviceSchema>;
