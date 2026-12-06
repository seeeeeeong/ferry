import {
  reduceHostState,
  type DeviceDto,
  type HostCommand,
  type HostEvent,
  type HostState,
} from '@ferry/contract';

import type { HostConnection } from '../api/host-client';
import { sendHostCommand } from '../api/host-client';
import type { HostShell, Payload } from '../api/host-shell';
import { otherDevicePanel } from '../features/invite/invite-view';
import { openDeviceSheet } from '../features/radar/device-sheet';
import { createRadar, type RadarView } from '../features/radar/radar-view';
import { errorMessage } from '../lib/errors';
import {
  deviceName,
  onlineDevices,
  radarMode,
  type ReceivingGroup,
} from '../lib/host-view';
import { SpeedMeter } from '../lib/speed-meter';
import { renderBody } from './body';
import { bubbleStatus, lastSeenText } from './device-status';
import type { HostPage } from './page';

const NOTICE_MS = 6000;

export class HostController {
  private state: HostState;
  private dismissedAt: string | undefined;
  private picking: Payload | undefined;
  private otherOpen = false;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly meters = new Map<string, SpeedMeter>();
  private readonly radar: RadarView;

  constructor(
    private readonly page: HostPage,
    private readonly shell: HostShell,
    initial: HostState,
  ) {
    this.state = initial;
    this.radar = createRadar({
      onDevice: (device) => {
        this.tapDevice(device);
      },
      onMenu: (device) => {
        this.openSheet(device);
      },
      onOverflow: (devices) => {
        this.notify(devices.map((device) => device.name).join(', '));
      },
    });
    page.radarSlot.append(this.radar.element);
  }

  apply(event: HostEvent): void {
    const before = this.state;
    this.state = reduceHostState(before, event, new Date().toISOString());
    this.track(event);
    this.announceArrivals(before);
    this.render();
  }

  replace(state: HostState): void {
    this.state = state;
    this.render();
  }

  connection(state: HostConnection): void {
    this.page.root.dataset.connection = state;
    if (state === 'closed') {
      this.notify('ferry has quit. Run it again in the terminal.', 0);
    }
  }

  hover(deviceId: string | undefined): void {
    this.radar.setHot(deviceId);
  }

  dropped(payload: Payload, deviceId: string | undefined): void {
    this.radar.setHot(undefined);
    this.page.root.classList.remove('dragging');
    const device = this.state.devices.find((entry) => entry.id === deviceId);
    if (device) {
      this.sendTo(payload, device);
      return;
    }
    const online = onlineDevices(this.state);
    if (online.length >= 2) {
      this.picking = payload;
      this.render();
      return;
    }
    void this.offer(payload, online[0]);
  }

  toggleOther(): void {
    this.otherOpen = !this.otherOpen;
    this.render();
  }

  cancel(): void {
    this.picking = undefined;
    this.otherOpen = false;
    this.render();
  }

  render(): void {
    const mode = radarMode(this.state);
    const { page, state } = this;
    page.root.dataset.mode = mode;
    this.radar.render({
      state,
      mode,
      picking: this.picking !== undefined,
      statusOf: (device) =>
        bubbleStatus(state, device, this.picking !== undefined),
    });
    page.body.replaceChildren(
      ...renderBody(this.bodyModel(mode), this.actions()),
    );
    page.folderPath.textContent = state.receiveDirectory ?? '';
    page.folderPath.title = state.receiveDirectory ?? '';
    page.otherButton.hidden = mode === 'scan';
    page.otherButton.setAttribute('aria-expanded', String(this.otherOpen));
    page.otherSlot.replaceChildren(
      ...(this.otherOpen ? [otherDevicePanel(state)] : []),
    );
  }

  private bodyModel(mode: ReturnType<typeof radarMode>) {
    return {
      state: this.state,
      mode,
      dismissedAt: this.dismissedAt,
      picking: this.picking !== undefined,
      speedOf: (group: ReceivingGroup) =>
        this.meters.get(group.deviceId ?? '')?.bytesPerSecond() ?? 0,
    };
  }

  private actions() {
    return {
      approve: (id: string) => {
        this.run({ command: 'approve', id });
      },
      decline: (id: string) => {
        this.run({ command: 'decline', id });
        this.notify('Declined');
      },
      reveal: (name: string) => {
        this.shell.reveal(name).catch((error: unknown) => {
          this.notify(errorMessage(error));
        });
      },
      dismissBatch: (at: string) => {
        this.dismissedAt = at;
        this.render();
      },
      withdraw: (id: string) => {
        this.run({ command: 'withdraw', id });
      },
      chooseFiles: () => {
        this.shell.pickFiles(this.soleTarget());
      },
    };
  }

  private soleTarget(): string | undefined {
    const online = onlineDevices(this.state);
    return online.length === 1 ? online[0]?.id : undefined;
  }

  private tapDevice(device: DeviceDto): void {
    if (device.state === 'pending') {
      this.page.body
        .querySelector('.ask')
        ?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (this.picking) {
      this.sendTo(this.picking, device);
      return;
    }
    this.shell.pickFiles(device.id);
  }

  private sendTo(payload: Payload, device: DeviceDto): void {
    if (device.state === 'pending') {
      this.notify('Approve this device before sending to it.');
      return;
    }
    void this.offer(payload, device);
  }

  private async offer(payload: Payload, device: DeviceDto | undefined) {
    this.picking = undefined;
    this.render();
    try {
      await this.shell.offer(payload, device?.id);
      if (device) {
        this.radar.celebrate(device.id);
      }
      if (device?.state === 'offline') {
        this.notify(`${device.name} can get it the next time it opens ferry.`);
      }
    } catch (error) {
      this.notify(errorMessage(error));
    }
  }

  private openSheet(device: DeviceDto): void {
    if (device.state === 'pending') {
      return;
    }
    openDeviceSheet(device, {
      lastSeen: lastSeenText(device),
      onRename: (name) => {
        this.run({ command: 'rename', id: device.id, name });
      },
      onForget: () => {
        this.run({ command: 'forget', id: device.id });
      },
    });
  }

  private run(command: HostCommand): void {
    sendHostCommand(command).catch((error: unknown) => {
      this.notify(errorMessage(error));
    });
  }

  private track(event: HostEvent): void {
    if (event.type !== 'upload-progress') {
      return;
    }
    const key = event.deviceId ?? '';
    const meter = this.meters.get(key) ?? new SpeedMeter();
    this.meters.set(key, meter);
    const received = this.state.uploads
      .filter((upload) => (upload.deviceId ?? '') === key)
      .reduce((sum, upload) => sum + upload.receivedBytes, 0);
    meter.record(performance.now(), received);
  }

  private announceArrivals(before: HostState): void {
    for (const device of this.state.devices) {
      const previous = before.devices.find((entry) => entry.id === device.id);
      if (device.state === 'online' && previous?.state !== 'online') {
        this.page.live.textContent = `${deviceName(this.state, device.id)} connected`;
      }
      if (device.state === 'pending' && previous === undefined) {
        this.page.live.textContent = `${device.name} wants to connect`;
      }
    }
  }

  private notify(text: string, ms = NOTICE_MS): void {
    clearTimeout(this.noticeTimer);
    this.page.notice.textContent = text;
    if (ms > 0) {
      this.noticeTimer = setTimeout(() => {
        this.page.notice.textContent = '';
      }, ms);
    }
  }
}
