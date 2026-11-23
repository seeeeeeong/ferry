import type { NetworkInterface } from '../model/network-interface.js';

export interface InterfaceSource {
  list(): readonly NetworkInterface[];
}
