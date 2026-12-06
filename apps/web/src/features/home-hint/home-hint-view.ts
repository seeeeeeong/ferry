import { CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

const DISMISSED_KEY = 'ferry.homeHintDismissed';

const isDismissed = (): boolean => {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

const remember = (): void => {
  try {
    localStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    return;
  }
};

const steps = (userAgent: string): string =>
  /iPhone|iPad/.test(userAgent)
    ? 'Tap Share, then Add to Home Screen.'
    : 'Open the browser menu, then Add to Home screen.';

export const mountHomeHint = (userAgent: string): HTMLElement | undefined => {
  if (isDismissed()) {
    return undefined;
  }
  const how = el('p', {
    className: 'tip-how',
    textContent: steps(userAgent),
    hidden: true,
  });
  const toggle = el('button', {
    className: 'link',
    type: 'button',
    textContent: 'How',
  });
  const close = el('button', {
    className: 'tip-close',
    type: 'button',
    ariaLabel: 'Hide this tip',
    innerHTML: CLOSE_ICON,
  });
  const element = el('aside', { className: 'tip' }, [
    el('div', { className: 'tip-line' }, [
      el('span', {
        className: 'tip-text',
        textContent: 'Add ferry to your Home Screen',
      }),
      toggle,
      close,
    ]),
    how,
  ]);
  toggle.addEventListener('click', () => {
    how.hidden = !how.hidden;
  });
  close.addEventListener('click', () => {
    remember();
    element.remove();
  });
  return element;
};
