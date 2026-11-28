export interface SleepBlocker {
  start(): void;
  stop(): void;
}

export const noSleepBlocker: SleepBlocker = {
  start: () => undefined,
  stop: () => undefined,
};
