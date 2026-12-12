import { z } from 'zod';

const KEY = 'skiff.remoteHost';

const recordSchema = z.object({
  hostId: z.string().min(1),
  remoteKey: z.string().min(1),
  deviceSecret: z.string().min(1),
});

export type RemoteHostRecord = z.infer<typeof recordSchema>;

const read = (storage: Storage | undefined): RemoteHostRecord | undefined => {
  try {
    const text = storage?.getItem(KEY) ?? 'null';
    return recordSchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
};

const attempt = (action: () => void): void => {
  try {
    action();
  } catch {
    return;
  }
};

export const createRemoteHostStore = (storage: Storage | undefined) => ({
  load: (): RemoteHostRecord | undefined => read(storage),
  save: (record: RemoteHostRecord): void => {
    attempt(() => {
      storage?.setItem(KEY, JSON.stringify(record));
    });
  },
  forget: (): void => {
    attempt(() => {
      storage?.removeItem(KEY);
    });
  },
});
