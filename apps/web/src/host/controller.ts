import {
  reduceHostState,
  type DeviceDto,
  type HostCommand,
  type HostEvent,
  type HostState,
} from '@ferry/contract';

import { sendHostCommand, type HostConnection } from '../api/host-client';
import type { HostShell, Payload } from '../api/host-shell';
import { openDeviceSheet } from '../features/devices/device-sheet';
import type { DeviceView } from '../features/devices/device-status';
import { errorMessage } from '../lib/errors';
import {
  deviceName,
  isWaiting,
  onlineDevices,
  slotItems,
  type ReceivingGroup,
  type SlotItem,
} from '../lib/host-view';
import {
  isRemembered,
  remember,
  rememberedSet,
  saveSet,
} from '../lib/remembered';
import { SpeedMeter } from '../lib/speed-meter';
import { deviceViews, lastSeenText } from './device-status';
import type { HostPage } from './page';
import { renderPage, type ViewActions, type ViewModel } from './render';

const NOTICE_MS = 6000;
type DeviceActionKey =
  | 'onDevice'
  | 'onMenu'
  | 'approve'
  | 'decline'
  | 'reveal'
  | 'withdraw'
  | 'dismissBatch';

const KEPT_APART_KEY = 'ferry.keptApart';
const MENU_TIP_KEY = 'ferry.menuTipSeen';
const CLOSED = 'ferry has quit. Run it again in the terminal.';

interface Ui {
  dismissedAt: string | undefined;
  picking: Payload | undefined;
  dragging: boolean;
  hot: string | undefined;
  connectOpen: boolean;
  promoted: number;
  notice: string;
  closed: boolean;
}

export class HostController {
  private state: HostState;
  private readonly ui: Ui = {
    dismissedAt: undefined,
    picking: undefined,
    dragging: false,
    hot: undefined,
    connectOpen: false,
    promoted: 0,
    notice: '',
    closed: false,
  };
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly meters = new Map<string, SpeedMeter>();
  private readonly keptApart = rememberedSet(KEPT_APART_KEY);
  private menuTipSeen = isRemembered(MENU_TIP_KEY);
  private readonly wideQuery = matchMedia('(min-width: 760px)');

  constructor(
    private readonly page: HostPage,
    private readonly shell: HostShell,
    initial: HostState,
  ) {
    this.state = initial;
    this.wideQuery.addEventListener('change', () => {
      this.render();
    });
  }

  apply(event: HostEvent): void {
    const before = this.state;
    this.state = reduceHostState(before, event, new Date().toISOString());
    this.track(event);
    this.announce(before);
    this.render();
  }

  replace(state: HostState): void {
    this.state = state;
    this.render();
  }

  connection(state: HostConnection): void {
    this.page.root.dataset.connection = state;
    this.ui.closed = state === 'closed';
    this.render();
  }

  dragging(active: boolean): void {
    this.ui.dragging = active;
    if (!active) {
      this.ui.hot = undefined;
    }
    this.render();
  }

  hover(deviceId: string | undefined): void {
    if (this.ui.hot !== deviceId) {
      this.ui.hot = deviceId;
      this.render();
    }
  }

  dropped(payload: Payload, deviceId: string | undefined): void {
    this.ui.dragging = false;
    this.ui.hot = undefined;
    const device = this.state.devices.find((entry) => entry.id === deviceId);
    if (device) {
      this.sendTo(payload, device);
      return;
    }
    const online = onlineDevices(this.state);
    if (online.length >= 2) {
      this.ui.picking = payload;
      this.render();
      return;
    }
    void this.offer(payload, online[0]);
  }

  chooseFiles(): void {
    const online = onlineDevices(this.state);
    this.shell.pickFiles(online.length === 1 ? online[0]?.id : undefined);
  }

  toggleConnect(): void {
    this.ui.connectOpen = !this.ui.connectOpen;
    this.render();
  }

  cancel(): void {
    this.ui.picking = undefined;
    this.ui.connectOpen = false;
    this.render();
  }

  render(): void {
    renderPage(this.page, this.model(), this.actions());
    this.page.root.classList.toggle(
      'dragging',
      this.ui.dragging || this.ui.picking !== undefined,
    );
  }

  private model(): ViewModel {
    const wide = this.shell.kind === 'browser' && this.wideQuery.matches;
    return {
      state: this.state,
      wide,
      waiting: isWaiting(this.state),
      slot: this.orderedSlot(),
      connectOpen: this.ui.connectOpen,
      devices: deviceViews(this.state, { hot: this.ui.hot }),
      dismissedAt: this.ui.dismissedAt,
      hint: this.hintText(),
      dropping: this.droppingMode(),
      chooseLabel: this.chooseLabel(),
      menuTip: this.menuTip(),
      speedOf: (group: ReceivingGroup) =>
        this.meters.get(group.deviceId ?? '')?.bytesPerSecond() ?? 0,
    };
  }

  private orderedSlot(): readonly SlotItem[] {
    const items = slotItems(this.state, {
      dismissedAt: this.ui.dismissedAt,
      problem: this.ui.closed ? CLOSED : undefined,
      keptApart: this.keptApart,
    });
    const shift = items.length === 0 ? 0 : this.ui.promoted % items.length;
    return [...items.slice(shift), ...items.slice(0, shift)];
  }

  private hintText(): string {
    return this.ui.notice;
  }

  private droppingMode(): 'drag' | 'pick' | undefined {
    if (this.ui.picking) {
      return 'pick';
    }
    return this.ui.dragging ? 'drag' : undefined;
  }

  private menuTip(): string | undefined {
    const [only, ...others] = onlineDevices(this.state);
    if (
      this.shell.kind !== 'mac' ||
      this.menuTipSeen ||
      !only ||
      others.length > 0
    ) {
      return undefined;
    }
    return `Tip: drop files on the ferry icon in the menu bar to send them to ${only.name} without opening this.`;
  }

  private chooseLabel(): string {
    const online = onlineDevices(this.state);
    const [only] = online;
    return online.length === 1 && only
      ? `Send to ${only.name}…`
      : 'Choose files';
  }

  private actions(): ViewActions {
    return { ...this.deviceActions(), ...this.slotActions() };
  }

  private deviceActions(): Pick<ViewActions, DeviceActionKey> {
    return {
      onDevice: (view) => {
        this.tapDevice(view);
      },
      onMenu: (view) => {
        this.openSheet(view.device);
      },
      approve: (id) => {
        this.run({ command: 'approve', id });
      },
      decline: (id) => {
        this.run({ command: 'decline', id });
      },
      reveal: (name) => {
        this.shell.reveal(name).catch((error: unknown) => {
          this.notify(errorMessage(error));
        });
      },
      withdraw: (id) => {
        this.run({ command: 'withdraw', id });
      },
      dismissBatch: (at) => {
        this.ui.dismissedAt = at;
        this.render();
      },
    };
  }

  private slotActions(): Omit<ViewActions, DeviceActionKey> {
    return {
      closeConnect: () => {
        this.ui.connectOpen = false;
        this.render();
      },
      promote: () => {
        this.ui.promoted++;
        this.render();
      },
      cancelPick: () => {
        this.cancel();
      },
      samePhone: (fresh, old) => {
        this.run({ command: 'forget', id: old.id });
        this.run({ command: 'rename', id: fresh.id, name: old.name });
      },
      keepBoth: (fresh) => {
        this.keptApart.add(fresh.id);
        saveSet(KEPT_APART_KEY, this.keptApart);
        this.render();
      },
      dismissMenuTip: () => {
        this.menuTipSeen = true;
        remember(MENU_TIP_KEY);
        this.render();
      },
    };
  }

  private tapDevice(view: DeviceView): void {
    const { device } = view;
    if (device.state === 'pending') {
      return;
    }
    if (this.ui.picking) {
      this.sendTo(this.ui.picking, device);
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

  private async offer(
    payload: Payload,
    device: DeviceDto | undefined,
  ): Promise<void> {
    this.ui.picking = undefined;
    this.render();
    try {
      await this.shell.offer(payload, device?.id);
      if (device?.state === 'offline') {
        this.notify(`${device.name} gets it the next time it opens ferry.`);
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

  private announce(before: HostState): void {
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

  private notify(text: string): void {
    clearTimeout(this.noticeTimer);
    this.ui.notice = text;
    this.render();
    this.noticeTimer = setTimeout(() => {
      this.ui.notice = '';
      this.render();
    }, NOTICE_MS);
  }
}
