import {
  downloadPath,
  viewableType,
  viewPath,
  type OutboxItemDto,
} from '@skiff/contract';

import { fileRow } from '../../components/file-row';
import { el, section } from '../../lib/dom';

export interface InboxView {
  readonly element: HTMLElement;
  render(items: readonly OutboxItemDto[]): void;
}

const openLink = (item: OutboxItemDto): HTMLAnchorElement[] =>
  viewableType(item.name) === undefined
    ? []
    : [
        el('a', {
          className: 'pill',
          href: viewPath(item.id),
          target: '_blank',
          rel: 'noopener',
          textContent: 'Open',
        }),
      ];

const itemRow = (item: OutboxItemDto): HTMLLIElement => {
  const row = fileRow(
    item.name,
    item.size,
    el('a', {
      className: 'file-name file-link',
      href: downloadPath(item.id),
      download: item.name,
      textContent: item.name,
    }),
  );
  row.append(
    ...openLink(item),
    el('a', {
      className: 'pill',
      href: downloadPath(item.id),
      download: item.name,
      ariaLabel: `Save ${item.name}`,
      textContent: 'Save',
    }),
  );
  return row;
};

export const mountInbox = (): InboxView => {
  const empty = el('p', {
    className: 'hint',
    textContent: 'Files the Mac sends show up here.',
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
