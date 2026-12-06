import { downloadPath, type OutboxItemDto } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

export interface NewItemBanner {
  readonly element: HTMLElement;
  show(items: readonly OutboxItemDto[]): void;
}

const save = (item: OutboxItemDto): HTMLAnchorElement =>
  el('a', {
    className: 'pill',
    href: downloadPath(item.id),
    download: item.name,
    textContent: 'Save',
    ariaLabel: `Save ${item.name}`,
  });

export const createNewItemBanner = (): NewItemBanner => {
  const close = el('button', {
    className: 'tip-close',
    type: 'button',
    ariaLabel: 'Hide',
    innerHTML: CLOSE_ICON,
  });
  const body = el('div', { className: 'new-body' });
  const element = el(
    'aside',
    { className: 'new-item', role: 'status', hidden: true },
    [body, close],
  );
  close.addEventListener('click', () => {
    element.hidden = true;
  });
  return {
    element,
    show(items) {
      const [first, ...rest] = items;
      if (!first) {
        return;
      }
      const more = rest.length > 0 ? ` and ${String(rest.length)} more` : '';
      body.replaceChildren(
        fileTile(first.name),
        el('div', { className: 'new-text' }, [
          el('span', { className: 'new-title', textContent: 'New from Mac' }),
          el('span', {
            className: 'new-name',
            textContent: `${first.name}${more}`,
            title: first.name,
          }),
        ]),
        save(first),
      );
      element.hidden = false;
    },
  };
};
