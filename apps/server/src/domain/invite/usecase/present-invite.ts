import type { ShareAddress } from '../../network/model/network-interface.js';
import { NoShareAddressError } from '../../network/model/no-share-address-error.js';
import type { AnnounceName } from '../../network/usecase/announce-name.js';
import type { ResolveShareAddress } from '../../network/usecase/resolve-share-address.js';
import type { OpenSession } from '../../session/usecase/open-session.js';
import type { InviteView } from '../model/invite-view.js';
import type { InvitePresenter } from '../port/invite-presenter.js';

export interface PresentInviteDeps {
  readonly openSession: OpenSession;
  readonly resolveShareAddress: ResolveShareAddress;
  readonly presenter: InvitePresenter;
  readonly announceName: AnnounceName;
  readonly port: number;
  readonly joinPath: (token: string) => string;
  readonly remoteLink?: (token: string) => string;
}

const UNAVAILABLE = Symbol('unavailable');

export class PresentInvite {
  private lastShown: string | typeof UNAVAILABLE | undefined;

  constructor(private readonly deps: PresentInviteDeps) {}

  async execute(): Promise<InviteView | undefined> {
    const address = this.findAddress();
    this.deps.announceName.execute(address?.address);
    if (!address) {
      await this.showUnavailable();
      return undefined;
    }
    const view = this.toView(address);
    if (view.url !== this.lastShown) {
      this.lastShown = view.url;
      await this.deps.presenter.show(view);
    }
    return view;
  }

  private findAddress(): ShareAddress | undefined {
    try {
      return this.deps.resolveShareAddress.execute();
    } catch (error) {
      if (error instanceof NoShareAddressError) {
        return undefined;
      }
      throw error;
    }
  }

  private toView(address: ShareAddress): InviteView {
    const invite = this.deps.openSession.execute();
    return {
      url: `http://${address.address}:${this.deps.port}${this.deps.joinPath(invite.token)}`,
      address: address.address,
      interfaceName: address.interfaceName,
      alternatives: address.alternatives.map(
        (alternative) => `${alternative.name} (${alternative.address})`,
      ),
      expiresAt: invite.expiresAt,
      localName: this.deps.announceName.localAuthority(),
      remoteUrl: this.deps.remoteLink?.(invite.token),
    };
  }

  private async showUnavailable(): Promise<void> {
    if (this.lastShown === UNAVAILABLE) {
      return;
    }
    this.lastShown = UNAVAILABLE;
    await this.deps.presenter.showUnavailable(
      new NoShareAddressError().message,
    );
  }
}
