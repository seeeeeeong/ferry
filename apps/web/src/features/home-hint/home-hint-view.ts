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

export const mountHomeHint = (
  address: string,
  userAgent: string,
): HTMLElement | undefined => {
  if (isDismissed()) {
    return undefined;
  }
  const close = el('button', {
    className: 'icon-button',
    type: 'button',
    ariaLabel: 'Hide this tip',
    innerHTML: CLOSE_ICON,
  });
  const element = el('section', { className: 'card home-hint' }, [
    el('div', { className: 'home-hint-text' }, [
      el('p', {
        className: 'home-hint-title',
        textContent: 'Keep ferry on your Home Screen',
      }),
      el('p', {
        className: 'hint',
        textContent: `${steps(userAgent)} Next time it opens ${address} without a QR code.`,
      }),
    ]),
    close,
  ]);
  close.addEventListener('click', () => {
    remember();
    element.remove();
  });
  return element;
};
