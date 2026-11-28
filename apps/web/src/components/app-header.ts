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
  const set = (state: ConnectionState): void => {
    const problem = PROBLEMS[state];
    element.dataset.state = state;
    status.hidden = problem === undefined;
    icon.hidden = state !== 'expired';
    label.textContent = problem ?? '';
  };
  set('connecting');
  return { element, set };
};
