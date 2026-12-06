import { el } from '../../lib/dom';

export const card = (
  label: string,
  children: readonly Node[],
  className = '',
): HTMLElement => {
  const element = el(
    'section',
    { className: `card ${className}`.trim(), ariaLabel: label },
    children,
  );
  element.setAttribute('role', 'group');
  return element;
};

export const button = (
  text: string,
  className: string,
  onClick: () => void,
): HTMLButtonElement => {
  const element = el('button', {
    className,
    type: 'button',
    textContent: text,
  });
  element.addEventListener('click', onClick);
  return element;
};

export const head = (children: readonly Node[]): HTMLElement =>
  el('div', { className: 'c-hd' }, children);

export const titles = (title: string, note?: string): HTMLElement =>
  el('div', { className: 'c-titles' }, [
    el('h3', { className: 'c-title', textContent: title }),
    ...(note === undefined
      ? []
      : [el('p', { className: 'c-note num', textContent: note })]),
  ]);
