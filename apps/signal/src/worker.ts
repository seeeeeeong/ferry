import type { Env } from './env.js';
import { hostIdOf } from './host-path.js';
import { HostRoom } from './host-room.js';

export { HostRoom };

export default {
  fetch(request: Request, env: Env): Promise<Response> | Response {
    const hostId = hostIdOf(request);
    return hostId === undefined
      ? new Response('Not found', { status: 404 })
      : env.HOSTS.get(env.HOSTS.idFromName(hostId)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
