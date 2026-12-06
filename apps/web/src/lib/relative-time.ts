const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

const startOfDay = (time: number): number => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

export const relativeTime = (iso: string, now: number = Date.now()): string => {
  const time = Date.parse(iso);
  const ago = now - time;
  if (ago < MINUTE_MS) {
    return 'just now';
  }
  if (ago < HOUR_MS) {
    return `${String(Math.floor(ago / MINUTE_MS))} min ago`;
  }
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS);
  if (days === 0) {
    return `${String(Math.floor(ago / HOUR_MS))} h ago`;
  }
  if (days === 1) {
    return 'yesterday';
  }
  if (ago < WEEK_MS) {
    return new Date(time).toLocaleDateString('en-US', { weekday: 'long' });
  }
  return 'last week';
};
