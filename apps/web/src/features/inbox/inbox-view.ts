import { downloadPath, type OutboxItemDto } from '@ferry/contract';

import { fileRow } from '../../components/file-row';
import { el, section } from '../../lib/dom';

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
    textContent: 'Nothing yet. Files you send from your Mac show up here.',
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
