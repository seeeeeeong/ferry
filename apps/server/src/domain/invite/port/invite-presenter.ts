import type { InviteView } from '../model/invite-view.js';

export interface InvitePresenter {
  show(view: InviteView): Promise<void>;
  showUnavailable(reason: string): Promise<void>;
}
