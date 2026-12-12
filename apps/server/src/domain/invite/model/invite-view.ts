export interface InviteView {
  readonly url: string;
  readonly address: string;
  readonly interfaceName: string;
  readonly alternatives: readonly string[];
  readonly expiresAt: Date;
  readonly localName: string | undefined;
  readonly remoteUrl: string | undefined;
}
