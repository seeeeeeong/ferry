import { el } from '../lib/dom';
import { CHECK_ICON, LAPTOP_ICON } from './icons';

export type HeroState =
  'idle' | 'pending' | 'rest' | 'sending' | 'sent' | 'failed';

export interface HeroView {
  readonly state: HeroState;
  readonly title: string;
  readonly notes: readonly string[];
  readonly ratio?: number;
}

export interface MacHero {
  readonly element: HTMLElement;
  readonly extra: HTMLElement;
  show(view: HeroView): void;
}

const disc = (): HTMLElement =>
  el('span', { className: 'hero-disc', innerHTML: LAPTOP_ICON }, [
    el('span', { className: 'hero-dot', innerHTML: CHECK_ICON }),
  ]);

const setProgress = (circle: HTMLElement, view: HeroView): void => {
  const ratio = view.ratio ?? 0;
  circle.style.setProperty('--p', `${(ratio * 100).toFixed(2)}%`);
  if (view.state === 'sending') {
    circle.setAttribute('role', 'progressbar');
    circle.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    return;
  }
  circle.removeAttribute('role');
  circle.removeAttribute('aria-valuenow');
};

const targetFor = (
  circle: HTMLElement,
  inputId: string | undefined,
): HTMLElement =>
  inputId === undefined
    ? el('div', { className: 'hero-target' }, [circle])
    : el(
        'label',
        {
          className: 'hero-target',
          htmlFor: inputId,
          ariaLabel: 'Choose files to send',
        },
        [circle],
      );

export const createMacHero = (inputId?: string): MacHero => {
  const circle = disc();
  const title = el('h2', { className: 'hero-title' });
  const notes = el('div', { className: 'hero-notes', ariaLive: 'polite' });
  const extra = el('div', { className: 'hero-extra' });
  const element = el('section', { className: 'hero' }, [
    targetFor(circle, inputId),
    title,
    notes,
    extra,
  ]);
  return {
    element,
    extra,
    show(view) {
      element.dataset.state = view.state;
      setProgress(circle, view);
      title.textContent = view.title;
      notes.replaceChildren(
        ...view.notes.map((note) =>
          el('p', { className: 'hero-note num', textContent: note }),
        ),
      );
    },
  };
};
