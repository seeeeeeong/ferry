import type { ConnectionState } from '../api/server-events';
import { el } from '../lib/dom';

const PROBLEMS: Partial<Record<ConnectionState, string>> = {
  offline: 'Reconnecting',
  expired: 'Scan the QR again',
};

export interface AppHeader {
  readonly element: HTMLElement;
  set(state: ConnectionState): void;
  setMac(name: string): void;
  setNote(text: string, pending: boolean): void;
}

export const createAppHeader = (): AppHeader => {
  const label = el('span', { className: 'who-name' });
  const who = el('span', { className: 'who', ariaLive: 'polite' }, [
    el('span', { className: 'who-dot' }),
    label,
  ]);
  const element = el('header', { className: 'top' }, [
    el('h1', { className: 'wordmark', textContent: 'skiff' }),
    who,
  ]);
  let macName = '';
  let current: ConnectionState = 'connecting';
  const show = (): void => {
    const problem = PROBLEMS[current];
    element.dataset.state = current;
    label.textContent = problem ?? macName;
    label.title = problem ?? macName;
    who.hidden = label.textContent === '';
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
    setNote(text, pending) {
      element.dataset.state = pending ? 'pending' : 'idle';
      label.textContent = text;
      who.hidden = text === '';
    },
  };
};
