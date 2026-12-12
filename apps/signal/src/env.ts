import type { HostRoom } from './host-room.js';

export interface Env {
  readonly HOSTS: DurableObjectNamespace<HostRoom>;
}
