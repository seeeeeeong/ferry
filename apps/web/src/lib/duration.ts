const SECOND_MS = 1000;
const MINUTE_S = 60;
const PRECISE_BELOW_S = 10;

export const formatDuration = (ms: number): string => {
  const exactSeconds = Math.max(0, ms / SECOND_MS);
  if (exactSeconds < PRECISE_BELOW_S) {
    return `${exactSeconds.toFixed(1)}s`;
  }
  const seconds = Math.round(exactSeconds);
  if (seconds < MINUTE_S) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / MINUTE_S);
  const rest = seconds % MINUTE_S;
  return `${minutes}m ${rest.toString().padStart(2, '0')}s`;
};

export const remainingTime = (
  remainingBytes: number,
  bytesPerSecond: number,
): string =>
  bytesPerSecond > 0
    ? formatDuration((remainingBytes / bytesPerSecond) * SECOND_MS)
    : '-';
