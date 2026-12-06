import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';
import type { DeviceView } from './device-status';

export interface DropLayerOptions {
  readonly title: string;
  readonly picking: boolean;
  readonly onPick: (view: DeviceView) => void;
  readonly onCancel: () => void;
}

const lineOf = (view: DeviceView): string =>
  view.device.state === 'online'
    ? 'Drop here to send'
    : 'Gets it the next time it opens ferry';

const zone = (
  view: DeviceView,
  options: DropLayerOptions,
  big: boolean,
): HTMLElement => {
  const { device } = view;
  const button = el(
    'button',
    {
      className: big ? 'zone big' : 'zone',
      type: 'button',
      ariaLabel: `Send to ${device.name}`,
    },
    [
      el('span', {
        className: 'zone-icon',
        innerHTML: deviceIcon(device.kind),
      }),
      el('span', {
        className: 'zone-name',
        textContent: big ? `Send to ${device.name}` : device.name,
      }),
      el('span', { className: 'zone-line', textContent: lineOf(view) }),
    ],
  );
  button.dataset.device = device.id;
  button.dataset.state = device.state;
  button.classList.toggle('hot', view.hot);
  button.addEventListener('click', () => {
    options.onPick(view);
  });
  return button;
};

const nobody = (): HTMLElement =>
  el('div', { className: 'zone big empty-zone' }, [
    el('span', { className: 'zone-name', textContent: 'No phone yet' }),
    el('span', {
      className: 'zone-line',
      textContent: 'The next phone that connects can download it.',
    }),
  ]);

const onlineZones = (
  online: readonly DeviceView[],
  options: DropLayerOptions,
): HTMLElement => {
  const [only] = online;
  const big = online.length === 1 && only !== undefined;
  return el(
    'div',
    { className: big ? 'zones' : 'zones grid' },
    big
      ? [zone(only, options, true)]
      : online.map((view) => zone(view, options, false)),
  );
};

const offlineZones = (
  offline: readonly DeviceView[],
  options: DropLayerOptions,
): HTMLElement[] =>
  offline.length === 0
    ? []
    : [
        el('p', {
          className: 'drop-sub',
          textContent: 'Offline, gets it next time',
        }),
        el(
          'div',
          { className: 'zones small' },
          offline.map((view) => zone(view, options, false)),
        ),
      ];

const zones = (
  targets: readonly DeviceView[],
  options: DropLayerOptions,
): HTMLElement[] => {
  const online = targets.filter((view) => view.device.state === 'online');
  const offline = targets.filter((view) => view.device.state === 'offline');
  if (online.length === 0 && offline.length === 0) {
    return [nobody()];
  }
  if (online.length === 0) {
    return [onlineZones(offline, options)];
  }
  return [onlineZones(online, options), ...offlineZones(offline, options)];
};

export const dropLayer = (
  targets: readonly DeviceView[],
  options: DropLayerOptions,
): HTMLElement => {
  const cancel = el('button', {
    className: 'link',
    type: 'button',
    textContent: 'Cancel',
  });
  cancel.addEventListener('click', options.onCancel);
  return el(
    'div',
    { className: 'drop-layer', role: 'dialog', ariaLabel: options.title },
    [
      el('p', { className: 'drop-title', textContent: options.title }),
      el('div', { className: 'drop-body' }, zones(targets, options)),
      ...(options.picking ? [cancel] : []),
    ],
  );
};
