const MEBIBYTE = 1024 * 1024;

export const MAX_PROBE_BYTES = 4096 * MEBIBYTE;
export const DEFAULT_PROBE_BYTES = 256 * MEBIBYTE;

export const probeSize = (requested: unknown): number => {
  const parsed = typeof requested === 'string' ? Number(requested) : Number.NaN;
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, MAX_PROBE_BYTES)
    : DEFAULT_PROBE_BYTES;
};
