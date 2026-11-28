import { open } from 'node:fs/promises';
import { join } from 'node:path';

const PREFIX = '.ferry-';
const PART = '.part';
const JOURNAL = '.json';
const PENDING = '.json.tmp';

export type PartFileKind = 'part' | 'journal' | 'pending';

export interface PartFile {
  readonly id: string;
  readonly kind: PartFileKind;
}

const KINDS: readonly (readonly [string, PartFileKind])[] = [
  [PART, 'part'],
  [PENDING, 'pending'],
  [JOURNAL, 'journal'],
];

export const partPath = (directory: string, id: string): string =>
  join(directory, `${PREFIX}${id}${PART}`);

export const journalPath = (directory: string, id: string): string =>
  join(directory, `${PREFIX}${id}${JOURNAL}`);

export const pendingJournalPath = (directory: string, id: string): string =>
  join(directory, `${PREFIX}${id}${PENDING}`);

export const parsePartFile = (name: string): PartFile | undefined => {
  if (!name.startsWith(PREFIX)) {
    return undefined;
  }
  const match = KINDS.find(([suffix]) => name.endsWith(suffix));
  if (!match) {
    return undefined;
  }
  const [suffix, kind] = match;
  return { id: name.slice(PREFIX.length, -suffix.length), kind };
};

export const syncPath = async (path: string, flags: string): Promise<void> => {
  const handle = await open(path, flags);
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
};
