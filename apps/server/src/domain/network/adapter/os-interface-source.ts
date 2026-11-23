import { networkInterfaces } from 'node:os';

import type { NetworkInterface } from '../model/network-interface.js';
import type { InterfaceSource } from '../port/interface-source.js';

export class OsInterfaceSource implements InterfaceSource {
  list(): readonly NetworkInterface[] {
    return Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
      (entries ?? []).map((entry) => ({
        name,
        address: entry.address,
        family: entry.family,
        internal: entry.internal,
      })),
    );
  }
}
