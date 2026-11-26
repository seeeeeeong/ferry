export const ratioOf = (done: number, total: number): number =>
  total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;

export const percentOf = (ratio: number): string =>
  `${Math.floor(Math.min(1, Math.max(0, ratio)) * 100)}%`;
