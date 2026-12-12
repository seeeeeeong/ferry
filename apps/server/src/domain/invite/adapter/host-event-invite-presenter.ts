import type { HostEvent } from '@skiff/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { InviteView } from '../model/invite-view.js';
import type { InvitePresenter } from '../port/invite-presenter.js';

export class HostEventInvitePresenter implements InvitePresenter {
  constructor(private readonly host: EventStream<HostEvent>) {}

  show(view: InviteView): Promise<void> {
    this.host.publish({
      type: 'invite',
      url: view.url,
      address: view.address,
      interfaceName: view.interfaceName,
      alternatives: [...view.alternatives],
      expiresAt: view.expiresAt.toISOString(),
      ...(view.localName === undefined ? {} : { localName: view.localName }),
      ...(view.remoteUrl === undefined ? {} : { remoteUrl: view.remoteUrl }),
    });
    return Promise.resolve();
  }

  showUnavailable(reason: string): Promise<void> {
    this.host.publish({ type: 'invite-unavailable', reason });
    return Promise.resolve();
  }
}
