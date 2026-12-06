import type { OutboxItemDto } from '@ferry/contract';

const ASK_WITHIN_MS = 24 * 60 * 60_000;

export const offersToAsk = (
  items: readonly OutboxItemDto[],
  handled: ReadonlySet<string>,
  now: number,
): readonly OutboxItemDto[] =>
  items.filter(
    (item) =>
      !handled.has(item.id) && now - Date.parse(item.offeredAt) < ASK_WITHIN_MS,
  );

export const stillOffered = (
  handled: ReadonlySet<string>,
  items: readonly OutboxItemDto[],
): Set<string> =>
  new Set(items.map((item) => item.id).filter((id) => handled.has(id)));
