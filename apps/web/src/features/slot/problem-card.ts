import { el } from '../../lib/dom';
import { card } from './slot-parts';

export const problemCard = (message: string): HTMLElement =>
  card(
    'Problem',
    [el('h3', { className: 'c-title danger', textContent: message })],
    'problem',
  );

export const moreRow = (
  count: number,
  summary: string,
  onClick: () => void,
): HTMLElement => {
  const row = el('button', { className: 'more', type: 'button' }, [
    el('b', { textContent: `+${String(count)} more` }),
    el('span', { className: 'more-note', textContent: summary }),
  ]);
  row.addEventListener('click', onClick);
  return row;
};
