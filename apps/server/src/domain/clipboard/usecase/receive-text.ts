import type { ClipboardEvents } from '../port/clipboard-events.js';
import type { Clipboard } from '../port/clipboard.js';

export interface ReceiveTextDeps {
  readonly clipboard: Clipboard;
  readonly events: ClipboardEvents;
}

export interface ReceivedText {
  readonly text: string;
  readonly deviceId: string | undefined;
}

export class ReceiveText {
  constructor(private readonly deps: ReceiveTextDeps) {}

  async execute(message: ReceivedText): Promise<void> {
    await this.deps.clipboard.write(message.text);
    this.deps.events.textReceived(message.text, message.deviceId);
  }
}
