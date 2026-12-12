import type { HostEvent } from '@skiff/contract';

export const createJsonLineReporter =
  (write: (text: string) => void): ((event: HostEvent) => void) =>
  (event) => {
    write(`${JSON.stringify(event)}\n`);
  };
