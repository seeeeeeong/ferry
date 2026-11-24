export interface ByteRange {
  readonly start: number;
  readonly end: number;
}

const isEmpty = (range: ByteRange): boolean => range.end <= range.start;

export const addRange = (
  ranges: readonly ByteRange[],
  range: ByteRange,
): readonly ByteRange[] => {
  if (isEmpty(range)) {
    return ranges;
  }
  const sorted = [...ranges, range].toSorted((a, b) => a.start - b.start);
  const merged: ByteRange[] = [];
  for (const next of sorted) {
    const last = merged.at(-1);
    if (last && next.start <= last.end) {
      merged[merged.length - 1] = {
        start: last.start,
        end: Math.max(last.end, next.end),
      };
    } else {
      merged.push(next);
    }
  }
  return merged;
};

export const removeRange = (
  ranges: readonly ByteRange[],
  range: ByteRange,
): readonly ByteRange[] =>
  ranges.filter(
    (candidate) =>
      candidate.start !== range.start || candidate.end !== range.end,
  );

export const totalBytes = (ranges: readonly ByteRange[]): number =>
  ranges.reduce((sum, range) => sum + range.end - range.start, 0);

export const contiguousEnd = (ranges: readonly ByteRange[]): number => {
  const first = ranges[0];
  return first?.start === 0 ? first.end : 0;
};

export const coversRange = (
  ranges: readonly ByteRange[],
  range: ByteRange,
): boolean =>
  isEmpty(range) ||
  ranges.some(
    (candidate) => candidate.start <= range.start && range.end <= candidate.end,
  );

export const overlapsRange = (
  ranges: readonly ByteRange[],
  range: ByteRange,
): boolean =>
  ranges.some(
    (candidate) => candidate.start < range.end && range.start < candidate.end,
  );
