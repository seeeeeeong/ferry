import type { ServerResponse } from 'node:http';

export const closeWhenStalled = (
  response: ServerResponse,
  idleMs: number,
): void => {
  let written = -1;
  const watchdog = setInterval(() => {
    const now = response.socket?.bytesWritten ?? written;
    if (now === written) {
      response.destroy();
      return;
    }
    written = now;
  }, idleMs);
  response.once('close', () => {
    clearInterval(watchdog);
  });
};
