import type { ConnectionState } from '../api/server-events';
import { el } from '../lib/dom';

const LABELS: Record<ConnectionState, string> = {
  connecting: 'Connecting',
  online: 'Connected',
  offline: 'Reconnecting',
  expired: 'Scan the QR again',
};

export interface ConnectionBadge {
  readonly element: HTMLElement;
  set(state: ConnectionState): void;
}

export const createConnectionBadge = (): ConnectionBadge => {
  const element = el('span', { className: 'badge' });
  const set = (state: ConnectionState): void => {
    element.dataset.state = state;
    element.textContent = LABELS[state];
  };
  set('connecting');
  return { element, set };
};
