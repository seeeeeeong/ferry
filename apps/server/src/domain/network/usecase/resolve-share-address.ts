import { pickShareAddress } from '../model/lan-address-policy.js';
import type { ShareAddress } from '../model/network-interface.js';
import { NoShareAddressError } from '../model/no-share-address-error.js';
import type { InterfaceSource } from '../port/interface-source.js';

export class ResolveShareAddress {
  constructor(private readonly source: InterfaceSource) {}

  execute(): ShareAddress {
    const address = pickShareAddress(this.source.list());
    if (!address) {
      throw new NoShareAddressError();
    }
    return address;
  }
}
