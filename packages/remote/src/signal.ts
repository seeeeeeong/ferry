import { z } from 'zod';

export const SIGNAL_LIMITS = {
  maxMessageBytes: 64 * 1024,
  maxPhones: 8,
} as const;

export const CLOSE_CODES = {
  badMessage: 4400,
  unauthorized: 4401,
  hostOffline: 4404,
  replaced: 4409,
  full: 4429,
} as const;

const peer = z.number().int().positive();

export const sealedSchema = z.object({
  seq: z.number().int().nonnegative(),
  iv: z.string().max(32),
  data: z.string().max(60_000),
});

export const phoneEnvelopeSchema = z.object({
  keyId: z.string().min(1).max(64),
  sealed: sealedSchema,
});

export const hostEnvelopeSchema = z.object({ sealed: sealedSchema });

export const iceServerSchema = z.object({
  urls: z.union([z.string(), z.array(z.string())]),
  username: z.string().optional(),
  credential: z.string().optional(),
});

const ready = z.object({
  type: z.literal('ready'),
  iceServers: z.array(iceServerSchema),
});

export const hostToRoomSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('host-hello'),
    hostAuth: z.string().min(1).max(64),
  }),
  z.object({ type: z.literal('to-phone'), peer, envelope: hostEnvelopeSchema }),
  z.object({ type: z.literal('drop-phone'), peer }),
]);

export const roomToHostSchema = z.discriminatedUnion('type', [
  ready,
  z.object({
    type: z.literal('from-phone'),
    peer,
    envelope: phoneEnvelopeSchema,
  }),
  z.object({ type: z.literal('phone-left'), peer }),
]);

export const phoneToRoomSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('to-host'), envelope: phoneEnvelopeSchema }),
]);

export const roomToPhoneSchema = z.discriminatedUnion('type', [
  ready,
  z.object({ type: z.literal('from-host'), envelope: hostEnvelopeSchema }),
  z.object({ type: z.literal('host-offline') }),
]);

export const negotiationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('description'),
    type: z.enum(['offer', 'answer']),
    sdp: z.string().max(20_000),
  }),
  z.object({
    kind: z.literal('candidate'),
    candidate: z.string().max(1024),
    sdpMid: z.string().nullable(),
    sdpMLineIndex: z.number().int().nullable(),
  }),
]);

export type PhoneEnvelope = z.infer<typeof phoneEnvelopeSchema>;
export type HostEnvelope = z.infer<typeof hostEnvelopeSchema>;
export type IceServer = z.infer<typeof iceServerSchema>;
export type HostToRoom = z.infer<typeof hostToRoomSchema>;
export type RoomToHost = z.infer<typeof roomToHostSchema>;
export type PhoneToRoom = z.infer<typeof phoneToRoomSchema>;
export type RoomToPhone = z.infer<typeof roomToPhoneSchema>;
export type Negotiation = z.infer<typeof negotiationSchema>;

export const DEFAULT_ICE_SERVERS: readonly IceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export const signalUrl = (
  base: string,
  hostId: string,
  role: 'host' | 'phone',
): string => {
  const url = new URL(
    `hosts/${hostId}`,
    base.endsWith('/') ? base : `${base}/`,
  );
  url.searchParams.set('role', role);
  return url.toString();
};
