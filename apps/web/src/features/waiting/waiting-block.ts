import { ROUTES, type HostState } from '@skiff/contract';

import { CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

const addressOf = ({ invite }: HostState): string =>
  invite.status === 'ready'
    ? (invite.localName ?? invite.address)
    : 'skiff.local';

const qrImage = (state: HostState): HTMLElement => {
  if (state.invite.status !== 'ready') {
    return el('div', { className: 'qr qr-missing' });
  }
  return el('div', { className: 'qr' }, [
    el('img', {
      src: `${ROUTES.hostQr}?v=${encodeURIComponent(state.invite.url)}`,
      alt: `QR code for ${addressOf(state)}`,
    }),
  ]);
};

const texts = (state: HostState): HTMLElement => {
  if (state.invite.status === 'unavailable') {
    return el('div', { className: 'wait-text' }, [
      el('h2', { className: 'wait-title', textContent: 'Connect to Wi-Fi' }),
      el('p', { className: 'wait-note', textContent: state.invite.reason }),
    ]);
  }
  return el('div', { className: 'wait-text' }, [
    el('h2', { className: 'wait-title', textContent: 'Scan to connect' }),
    el('p', {
      className: 'wait-note',
      textContent: `or open ${addressOf(state)}`,
    }),
  ]);
};

export const waitingBlock = (state: HostState): HTMLElement =>
  el('section', { className: 'waiting' }, [
    el('div', { className: 'radar' }, [
      el('i'),
      el('i'),
      el('i'),
      qrImage(state),
    ]),
    texts(state),
  ]);

export const connectCard = (
  state: HostState,
  onClose: () => void,
): HTMLElement => {
  const close = el('button', {
    className: 'icon-btn',
    type: 'button',
    ariaLabel: 'Close',
    innerHTML: CLOSE_ICON,
  });
  close.addEventListener('click', onClose);
  return el('section', { className: 'card connect' }, [
    el('div', { className: 'connect-body' }, [qrImage(state), texts(state)]),
    close,
  ]);
};
