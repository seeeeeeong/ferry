import type { HostEvent, ServerEvent } from '@localdrop/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { ClipboardEvents } from '../port/clipboard-events.js';

export interface ClipboardEventStreams {
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
}

export class BroadcastClipboardEvents implements ClipboardEvents {
  constructor(private readonly streams: ClipboardEventStreams) {}

  textReceived(text: string): void {
    const event = { type: 'text-received', length: text.length } as const;
    this.streams.phone.publish(event);
    this.streams.host.publish(event);
  }
}
