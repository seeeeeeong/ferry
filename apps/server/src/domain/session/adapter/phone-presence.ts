import type { ServerResponse } from 'node:http';

import type { DeviceConnections } from '../port/device-connections.js';
import type { DeviceRoster } from '../usecase/device-roster.js';

export interface PhonePresenceOptions {
  readonly roster: DeviceRoster;
  readonly graceMs: number;
}

export class PhonePresence implements DeviceConnections {
  private readonly open = new Map<string, Set<ServerResponse>>();

  constructor(private readonly options: PhonePresenceOptions) {}

  track(deviceId: string, response: ServerResponse): void {
    const responses = this.open.get(deviceId) ?? new Set();
    responses.add(response);
    this.open.set(deviceId, responses);
    this.options.roster.connect(deviceId);
    response.once('close', () => {
      responses.delete(response);
      if (responses.size === 0) {
        this.open.delete(deviceId);
      }
      setTimeout(() => {
        this.options.roster.disconnect(deviceId);
      }, this.options.graceMs).unref();
    });
  }

  close(deviceId: string): void {
    for (const response of this.open.get(deviceId) ?? []) {
      response.end();
    }
  }
}
