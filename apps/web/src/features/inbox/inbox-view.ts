import {
  downloadPath,
  formatBytes,
  type OutboxItemDto,
} from '@localdrop/contract';

import { el, section } from '../../lib/dom';

export interface InboxView {
  readonly element: HTMLElement;
  render(items: readonly OutboxItemDto[]): void;
}

const itemRow = (item: OutboxItemDto): HTMLLIElement =>
  el('li', { className: 'file-row' }, [
    el('a', {
      className: 'file-name file-link',
      href: downloadPath(item.id),
      download: item.name,
      textContent: item.name,
    }),
    el('span', { className: 'file-meta', textContent: formatBytes(item.size) }),
  ]);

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
