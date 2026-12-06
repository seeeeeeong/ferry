import {
  initialHostState,
  reduceHostState,
  type HostEvent,
  type HostState,
} from '@ferry/contract';

import type { EventStream } from '../../../common/events/event-stream.js';

export interface HostStateStoreDeps {
  readonly events: EventStream<HostEvent>;
  readonly now: () => Date;
}

export class HostStateStore {
  private state: HostState = initialHostState;

  constructor(deps: HostStateStoreDeps) {
    deps.events.subscribe((event) => {
      this.state = reduceHostState(this.state, event, deps.now().toISOString());
    });
  }

  current(): HostState {
    return this.state;
  }
}
