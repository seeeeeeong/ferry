import { formatBytes, type UnfinishedUploadDto } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { el } from '../../lib/dom';

export interface UnfinishedListView {
  readonly element: HTMLElement;
  render(items: readonly UnfinishedUploadDto[]): void;
}

const RESUME_HINT = 'Pick the same file again to continue.';

const unfinishedRow = (item: UnfinishedUploadDto): HTMLLIElement =>
  el('li', { className: 'file-row' }, [
    fileTile(item.name),
    el('div', { className: 'file-text' }, [
      el('span', { className: 'file-name', textContent: item.name }),
      el('span', {
        className: 'file-meta',
        textContent: `${formatBytes(item.receivedBytes)} of ${formatBytes(item.size)} on your Mac`,
      }),
    ]),
  ]);

export const createUnfinishedList = (): UnfinishedListView => {
  const list = el('ul', { className: 'file-list' });
  const element = el('aside', { className: 'banner' }, [
    el('p', { className: 'banner-title', textContent: 'Unfinished files' }),
    list,
    el('p', { className: 'unfinished-hint', textContent: RESUME_HINT }),
  ]);
  element.hidden = true;
  return {
    element,
    render: (items) => {
      list.replaceChildren(...items.map(unfinishedRow));
      element.hidden = items.length === 0;
    },
  };
};
