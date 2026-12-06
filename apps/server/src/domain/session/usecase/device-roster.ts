import { isWaiting } from '../model/access-policy.js';
import type { AccessRequest, Device, DeviceView } from '../model/session.js';
import type { Clock } from '../port/clock.js';
import type { DeviceEvents } from '../port/device-events.js';
import type { DeviceStore } from '../port/device-store.js';
import type { SessionStore } from '../port/session-store.js';

export interface DeviceRosterDeps {
  readonly devices: DeviceStore;
  readonly store: SessionStore;
  readonly events: DeviceEvents;
  readonly clock: Clock;
}

const byRecentFirst = (a: DeviceView, b: DeviceView): number =>
  b.lastSeenAt.getTime() - a.lastSeenAt.getTime();

const toPendingView = (request: AccessRequest): DeviceView => ({
  id: request.id,
  name: request.name,
  kind: request.kind,
  state: 'pending',
  lastSeenAt: request.createdAt,
  code: request.code,
});

export class DeviceRoster {
  private readonly connections = new Map<string, number>();

  constructor(private readonly deps: DeviceRosterDeps) {}

  views(): readonly DeviceView[] {
    const now = this.deps.clock.now();
    const waiting = this.deps.store
      .accessRequests()
      .filter((request) => isWaiting(request, now))
      .map(toPendingView);
    const devices = this.deps.devices
      .list()
      .map((device) => this.toView(device));
    return [...waiting, ...devices].sort(byRecentFirst);
  }

  announce(): void {
    this.deps.events.devicesChanged(this.views());
  }

  isOnline(id: string): boolean {
    return (this.connections.get(id) ?? 0) > 0;
  }

  connect(id: string): void {
    const count = this.connections.get(id) ?? 0;
    this.connections.set(id, count + 1);
    this.touch(id);
    if (count === 0) {
      this.announce();
    }
  }

  disconnect(id: string): void {
    const count = (this.connections.get(id) ?? 0) - 1;
    if (count > 0) {
      this.connections.set(id, count);
      return;
    }
    this.connections.delete(id);
    this.touch(id);
    this.announce();
  }

  forget(id: string): void {
    this.connections.delete(id);
  }

  private touch(id: string): void {
    const device = this.deps.devices.find(id);
    if (device) {
      this.deps.devices.save({ ...device, lastSeenAt: this.deps.clock.now() });
    }
  }

  private toView(device: Device): DeviceView {
    return {
      id: device.id,
      name: device.name,
      kind: device.kind,
      state: this.isOnline(device.id) ? 'online' : 'offline',
      lastSeenAt: device.lastSeenAt,
    };
  }
}
