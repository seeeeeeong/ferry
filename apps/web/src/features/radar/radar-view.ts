import { ROUTES, type DeviceDto, type HostState } from '@ferry/contract';

import { LAPTOP_ICON } from '../../components/icons';
import { el } from '../../lib/dom';
import {
  GEOMETRY,
  layoutRadar,
  type Placement,
  type RadarMode,
} from '../../lib/radar-layout';
import { createBubble, type Bubble, type BubbleStatus } from './bubble';

export interface RadarModel {
  readonly state: HostState;
  readonly mode: RadarMode;
  readonly picking: boolean;
  readonly statusOf: (device: DeviceDto) => BubbleStatus;
}

export interface RadarCallbacks {
  readonly onDevice: (device: DeviceDto) => void;
  readonly onMenu: (device: DeviceDto) => void;
  readonly onOverflow: (devices: readonly DeviceDto[]) => void;
}

const DEFAULT_WIDTH = 328;
const HALF_BUBBLE = 46;

const ringOf = (device: DeviceDto): 1 | 2 =>
  device.state === 'offline' ? 2 : 1;

const qrSource = (state: HostState): string | undefined =>
  state.invite.status === 'ready'
    ? `${ROUTES.hostQr}?v=${encodeURIComponent(state.invite.url)}`
    : undefined;

export class RadarView {
  readonly element: HTMLElement;
  private readonly qr = el('img', {
    className: 'qr',
    alt: 'QR code to connect a phone',
  });
  private readonly problem = el('p', { className: 'radar-problem' });
  private readonly overflow = el('button', {
    className: 'bubble overflow',
    type: 'button',
  });
  private readonly bubbles = new Map<string, Bubble>();
  private overflowDevices: readonly DeviceDto[] = [];

  constructor(private readonly callbacks: RadarCallbacks) {
    const mac = el('span', { className: 'mac-core' }, [
      el('span', { className: 'mac-orb', innerHTML: LAPTOP_ICON }),
      el('span', { className: 'mac-name', textContent: 'This Mac' }),
    ]);
    this.element = el('div', { className: 'radar' }, [
      ...[0, 1, 2].map((index) =>
        el('div', { className: `ring r${String(index)}` }),
      ),
      ...[0, 1, 2].map(() => el('div', { className: 'ping' })),
      el('div', { className: 'core' }, [this.qr, this.problem, mac]),
      this.overflow,
    ]);
    this.overflow.addEventListener('click', () => {
      callbacks.onOverflow(this.overflowDevices);
    });
  }

  render(model: RadarModel): void {
    this.setGeometry(model.mode);
    this.element.classList.toggle('picking', model.picking);
    this.showInvite(model.state);
    this.placeAll(model);
  }

  setHot(deviceId: string | undefined): void {
    for (const [id, bubble] of this.bubbles) {
      bubble.element.classList.toggle('hot', id === deviceId);
    }
  }

  celebrate(deviceId: string): void {
    const bubble = this.bubbles.get(deviceId)?.element;
    if (!bubble) {
      return;
    }
    bubble.classList.remove('got');
    requestAnimationFrame(() => {
      bubble.classList.add('got');
    });
  }

  private setGeometry(mode: RadarMode): void {
    const geometry = GEOMETRY[mode];
    const { style } = this.element;
    this.element.dataset.mode = mode;
    style.setProperty('--h', `${String(geometry.height)}px`);
    style.setProperty('--cy', `${String(geometry.centerY)}px`);
    style.setProperty('--orb', `${String(geometry.orb)}px`);
    for (const [index, radius] of geometry.rings.entries()) {
      style.setProperty(`--r${String(index)}`, `${String(radius)}px`);
    }
  }

  private showInvite(state: HostState): void {
    const { invite } = state;
    this.problem.textContent =
      invite.status === 'unavailable' ? 'Connect to Wi-Fi or a hotspot' : '';
    const source = qrSource(state);
    this.qr.hidden = source === undefined;
    if (source !== undefined && this.qr.getAttribute('src') !== source) {
      this.qr.src = source;
    }
  }

  private placeAll(model: RadarModel): void {
    const devices = model.mode === 'scan' ? [] : model.state.devices;
    const layout = layoutRadar({
      width: this.element.clientWidth || DEFAULT_WIDTH,
      mode: model.mode,
      devices: devices.map((device) => ({
        id: device.id,
        ring: ringOf(device),
      })),
    });
    const spots = new Map(layout.placed.map((spot) => [spot.id, spot]));
    this.removeMissing(spots);
    for (const device of devices) {
      const spot = spots.get(device.id);
      if (spot) {
        this.place(device, spot, model);
      }
    }
    this.overflowDevices = devices.filter((device) =>
      layout.overflow.includes(device.id),
    );
    this.overflow.hidden = this.overflowDevices.length === 0;
    this.overflow.textContent = `+${String(this.overflowDevices.length)}`;
  }

  private removeMissing(spots: ReadonlyMap<string, Placement>): void {
    for (const [id, bubble] of this.bubbles) {
      if (!spots.has(id)) {
        bubble.element.remove();
        this.bubbles.delete(id);
      }
    }
  }

  private place(device: DeviceDto, spot: Placement, model: RadarModel): void {
    const bubble = this.bubbleFor(device);
    bubble.update(model.statusOf(device));
    const top = spot.y - GEOMETRY[model.mode].orb / 2;
    bubble.element.style.transform = `translate(${String(spot.x - HALF_BUBBLE)}px, ${String(top)}px)`;
  }

  private bubbleFor(device: DeviceDto): Bubble {
    const existing = this.bubbles.get(device.id);
    if (existing) {
      return existing;
    }
    const bubble = createBubble(device);
    bubble.element.addEventListener('click', () => {
      this.callbacks.onDevice(bubble.current());
    });
    bubble.element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.callbacks.onMenu(bubble.current());
    });
    this.bubbles.set(device.id, bubble);
    this.element.append(bubble.element);
    return bubble;
  }
}

export const createRadar = (callbacks: RadarCallbacks): RadarView =>
  new RadarView(callbacks);
