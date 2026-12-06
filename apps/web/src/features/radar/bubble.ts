import type { DeviceDto } from '@ferry/contract';

import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';

export interface BubbleStatus {
  readonly device: DeviceDto;
  readonly line: string;
  readonly label: string;
  readonly progress: number | undefined;
}

export interface Bubble {
  readonly element: HTMLButtonElement;
  update(status: BubbleStatus): void;
  current(): DeviceDto;
}

export const createBubble = (device: DeviceDto): Bubble => {
  let latest = device;
  const icon = el('span', { className: 'orb-icon' });
  const orb = el('span', { className: 'orb' }, [
    icon,
    el('i', { className: 'dot' }),
  ]);
  const name = el('span', { className: 'bubble-name' });
  const line = el('span', { className: 'bubble-line' });
  const element = el(
    'button',
    { className: 'bubble arriving', type: 'button' },
    [orb, name, line],
  );
  element.dataset.device = device.id;
  element.addEventListener('animationend', () => {
    element.classList.remove('arriving');
  });
  return {
    element,
    current: () => latest,
    update(status) {
      latest = status.device;
      element.dataset.state = status.device.state;
      element.setAttribute('aria-label', status.label);
      icon.innerHTML = deviceIcon(status.device.kind);
      name.textContent = status.device.name;
      name.title = status.device.name;
      line.textContent = status.line;
      element.classList.toggle('busy', status.progress !== undefined);
      element.style.setProperty('--p', String(status.progress ?? 0));
    },
  };
};
