import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';
import type { DeviceActions } from './device-row';
import type { DeviceView } from './device-status';

const trailing = (view: DeviceView): HTMLElement => {
  if (view.progress === undefined) {
    return el('span', { className: 'dv-dot' });
  }
  const ring = el('span', { className: 'mini-ring' });
  ring.style.setProperty('--p', `${String(view.progress * 100)}%`);
  return ring;
};

const deviceItem = (view: DeviceView, actions: DeviceActions): HTMLElement => {
  const { device } = view;
  const button = el(
    'button',
    {
      className: 'dv',
      type: 'button',
      title: view.title,
      ariaLabel: view.label,
    },
    [
      el('span', { className: 'dv-ic', innerHTML: deviceIcon(device.kind) }),
      el('span', {
        className: 'dv-name',
        textContent:
          device.state === 'pending' ? `${device.name}, waiting` : device.name,
      }),
      trailing(view),
    ],
  );
  button.dataset.device = device.id;
  button.dataset.state = device.state;
  button.classList.toggle('hot', view.hot);
  button.addEventListener('click', () => {
    actions.onDevice(view);
  });
  button.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    actions.onMenu(view);
  });
  return button;
};

export const deviceList = (
  views: readonly DeviceView[],
  actions: DeviceActions,
): HTMLElement[] =>
  views.length === 0
    ? [el('p', { className: 'empty', textContent: 'No devices yet.' })]
    : views.map((view) => deviceItem(view, actions));
