import { el } from '../lib/dom';
import { SEND_ICON } from './icons';

export type DialState = 'idle' | 'running' | 'done' | 'failed';

export interface DialView {
  readonly state: DialState;
  readonly ratio: number;
  readonly value: string;
  readonly hint: string;
  readonly meta: string;
}

export interface ProgressDial {
  readonly element: HTMLElement;
  show(view: DialView): void;
}

export const createProgressDial = (inputId: string): ProgressDial => {
  const value = el('strong', { className: 'dial-value' });
  const hint = el('span', { className: 'dial-hint' });
  const meta = el('p', { className: 'dial-meta', ariaLive: 'polite' });
  const dial = el('label', { className: 'dial', htmlFor: inputId }, [
    el('span', { className: 'dial-ring' }, [
      el('span', { className: 'dial-face' }, [
        el('span', { className: 'dial-icon', innerHTML: SEND_ICON }),
        value,
        hint,
      ]),
    ]),
  ]);
  const element = el('div', { className: 'hero' }, [dial, meta]);
  return {
    element,
    show(view) {
      element.dataset.state = view.state;
      element.style.setProperty('--p', view.ratio.toFixed(4));
      value.textContent = view.value;
      hint.textContent = view.hint;
      meta.textContent = view.meta;
    },
  };
};
