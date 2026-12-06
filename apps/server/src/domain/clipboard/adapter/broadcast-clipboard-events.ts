import type { HostEvent, ServerEvent } from '@ferry/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { ClipboardEvents } from '../port/clipboard-events.js';

export interface ClipboardEventStreams {
  readonly phone: EventStream<ServerEvent>;
  readonly host: EventStream<HostEvent>;
}

const fromDevice = (deviceId: string | undefined): { deviceId?: string } =>
  deviceId === undefined ? {} : { deviceId };

export class BroadcastClipboardEvents implements ClipboardEvents {
  constructor(private readonly streams: ClipboardEventStreams) {}

  textReceived(text: string, deviceId: string | undefined): void {
    this.streams.phone.publish({ type: 'text-received', length: text.length });
    this.streams.host.publish({
      type: 'text-received',
      length: text.length,
      ...fromDevice(deviceId),
    });
  }

  imageCopied(name: string, deviceId: string | undefined): void {
    this.streams.host.publish({
      type: 'image-copied',
      name,
      ...fromDevice(deviceId),
    });
  }
}
