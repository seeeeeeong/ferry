import type { ClipboardEvents } from '../port/clipboard-events.js';
import type { Clipboard } from '../port/clipboard.js';

export interface ReceiveTextDeps {
  readonly clipboard: Clipboard;
  readonly events: ClipboardEvents;
}

export class ReceiveText {
  constructor(private readonly deps: ReceiveTextDeps) {}

  async execute(text: string): Promise<void> {
    await this.deps.clipboard.write(text);
    this.deps.events.textReceived(text);
  }
}
