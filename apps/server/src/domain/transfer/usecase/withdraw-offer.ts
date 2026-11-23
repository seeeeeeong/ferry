import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import type { Outbox } from '../port/outbox.js';
import type { TransferEvents } from '../port/transfer-events.js';

export interface WithdrawOfferDeps {
  readonly outbox: Outbox;
  readonly events: TransferEvents;
}

export class WithdrawOffer {
  constructor(private readonly deps: WithdrawOfferDeps) {}

  execute(id: string): void {
    if (!this.deps.outbox.remove(id)) {
      throw new OutboxItemNotFoundError(id);
    }
    this.deps.events.outboxChanged(this.deps.outbox.list());
  }
}
