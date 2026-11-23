import type { ServerEvent } from '@localdrop/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { ClipboardEvents } from '../port/clipboard-events.js';

export class BroadcastClipboardEvents implements ClipboardEvents {
  constructor(
    private readonly stream: EventStream<ServerEvent>,
    private readonly log: (line: string) => void,
  ) {}

  textReceived(text: string): void {
    this.log(
      `Copied text from the phone to the clipboard (${text.length} characters)`,
    );
    this.stream.publish({ type: 'text-received', length: text.length });
  }
}
