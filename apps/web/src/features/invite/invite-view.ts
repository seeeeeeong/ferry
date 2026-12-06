import { ROUTES, type HostState } from '@ferry/contract';

import { GLOBE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

const addressOf = ({ invite }: HostState): string | undefined =>
  invite.status === 'ready' ? (invite.localName ?? invite.address) : undefined;

export const scanBlock = (state: HostState): HTMLElement => {
  const address = addressOf(state);
  const remembered = state.devices.some((device) => device.state === 'offline');
  return el('section', { className: 'blk center' }, [
    el('p', {
      className: 'title',
      textContent: "Scan with your phone's camera",
    }),
    ...(address === undefined
      ? []
      : [
          el('span', { className: 'addr num' }, [
            el('span', { className: 'addr-icon', innerHTML: GLOBE_ICON }),
            address,
          ]),
        ]),
    el('p', {
      className: 'lead',
      textContent: remembered
        ? 'A phone that joined before connects again from its saved icon.'
        : 'Or open the address above in the phone’s browser.',
    }),
  ]);
};

export const otherDevicePanel = (state: HostState): HTMLElement => {
  const address = addressOf(state);
  const qr = el('img', { className: 'qr', alt: 'QR code to connect a phone' });
  if (state.invite.status === 'ready') {
    qr.src = `${ROUTES.hostQr}?v=${encodeURIComponent(state.invite.url)}`;
  }
  return el('div', { className: 'other', id: 'other-device' }, [
    qr,
    el('p', { textContent: "Scan with the phone's camera" }),
    el('span', { className: 'lead num', textContent: address ?? '' }),
  ]);
};
