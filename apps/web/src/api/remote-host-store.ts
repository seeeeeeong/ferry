import { z } from 'zod';

const KEY = 'skiff.remoteHost';

const recordSchema = z.object({
  hostId: z.string().min(1),
  remoteKey: z.string().min(1),
  deviceSecret: z.string().min(1),
});

export type RemoteHostRecord = z.infer<typeof recordSchema>;

const parse = (text: string | null): RemoteHostRecord | undefined => {
  try {
    return recordSchema.safeParse(JSON.parse(text ?? 'null')).data;
  } catch {
    return undefined;
  }
};

export const createRemoteHostStore = (storage: Storage | undefined) => ({
  load: (): RemoteHostRecord | undefined =>
    parse(storage?.getItem(KEY) ?? null),
  save: (record: RemoteHostRecord): void => {
    try {
      storage?.setItem(KEY, JSON.stringify(record));
    } catch {
      return;
    }
  },
  forget: (): void => {
    storage?.removeItem(KEY);
  },
});
