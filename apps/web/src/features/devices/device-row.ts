import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';
import type { DeviceView } from './device-status';

export interface DeviceActions {
  readonly onDevice: (view: DeviceView) => void;
  readonly onMenu: (view: DeviceView) => void;
}

const avatar = (view: DeviceView, actions: DeviceActions): HTMLElement => {
  const { device } = view;
  const disc = el(
    'span',
    { className: 'disc', innerHTML: deviceIcon(device.kind) },
    [el('span', { className: 'dot' })],
  );
  disc.style.setProperty('--p', `${String((view.progress ?? 0) * 100)}%`);
  const button = el(
    'button',
    {
      className: 'av',
      type: 'button',
      title: view.title,
      ariaLabel: view.label,
    },
    [
      disc,
      el('span', {
        className: 'nm',
        textContent: device.state === 'pending' ? 'Pending' : device.name,
      }),
    ],
  );
  button.setAttribute('role', 'listitem');
  button.dataset.device = device.id;
  button.dataset.state = device.state;
  button.classList.toggle('busy', view.progress !== undefined);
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

export const deviceRow = (
  views: readonly DeviceView[],
  actions: DeviceActions,
): HTMLElement => {
  const row = el(
    'div',
    { className: 'av-row', ariaLabel: 'Devices' },
    views.map((view) => avatar(view, actions)),
  );
  row.setAttribute('role', 'list');
  return row;
};
