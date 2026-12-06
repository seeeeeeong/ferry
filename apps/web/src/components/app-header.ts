import type { ConnectionState } from '../api/server-events';
import { el } from '../lib/dom';
import { QR_ICON } from './icons';

const PROBLEMS: Partial<Record<ConnectionState, string>> = {
  offline: 'Reconnecting',
  expired: 'Scan the QR again',
};

export interface AppHeader {
  readonly element: HTMLElement;
  set(state: ConnectionState): void;
  setMac(name: string): void;
}

export const createAppHeader = (): AppHeader => {
  const icon = el('span', { className: 'status-icon', innerHTML: QR_ICON });
  const label = el('span');
  const status = el('span', { className: 'status-pill', ariaLive: 'polite' }, [
    icon,
    label,
  ]);
  const element = el('header', { className: 'top' }, [
    el('h1', { className: 'wordmark', textContent: 'ferry' }),
    status,
  ]);
  let macName = '';
  let current: ConnectionState = 'connecting';
  const show = (): void => {
    const problem = PROBLEMS[current];
    const connected =
      current === 'online' && macName !== '' ? `Connected to ${macName}` : '';
    element.dataset.state = current;
    status.hidden = problem === undefined && connected === '';
    icon.hidden = current !== 'expired';
    label.textContent = problem ?? connected;
  };
  show();
  return {
    element,
    set(state) {
      current = state;
      show();
    },
    setMac(name) {
      macName = name;
      show();
    },
  };
};
