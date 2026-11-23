export interface NetworkInterface {
  readonly name: string;
  readonly address: string;
  readonly family: 'IPv4' | 'IPv6';
  readonly internal: boolean;
}

export interface ShareAddress {
  readonly address: string;
  readonly interfaceName: string;
  readonly alternatives: readonly NetworkInterface[];
}
