import { downloadPath, type OutboxItemDto } from '@localdrop/contract';

import { el, section } from '../../lib/dom';
import { fileRow } from '../../lib/file-row';

export interface InboxView {
  readonly element: HTMLElement;
  render(items: readonly OutboxItemDto[]): void;
}

const itemRow = (item: OutboxItemDto): HTMLLIElement =>
  fileRow(
    item.name,
    item.size,
    el('a', {
      className: 'file-name file-link',
      href: downloadPath(item.id),
      download: item.name,
      textContent: item.name,
    }),
  );

export const mountInbox = (): InboxView => {
  const empty = el('p', {
    className: 'hint',
    textContent:
      'Nothing yet. Drag files into the terminal on your Mac and press Enter.',
  });
  const list = el('ul', { className: 'file-list' });
  return {
    element: section('From Mac', [empty, list]),
    render(items) {
      empty.hidden = items.length > 0;
      list.replaceChildren(...items.toReversed().map(itemRow));
    },
  };
};
