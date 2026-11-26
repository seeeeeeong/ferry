import { formatBytes } from '@ferry/contract';

import { el } from '../lib/dom';
import { fileBadge } from '../lib/file-badge';
import { fileKind } from '../lib/file-kind';

export const fileTile = (name: string): HTMLSpanElement => {
  const tile = el('span', {
    className: 'file-badge',
    textContent: fileBadge(name),
  });
  tile.dataset.kind = fileKind(name);
  return tile;
};

export const fileRow = (
  name: string,
  size: number,
  label: Node,
): HTMLLIElement =>
  el('li', { className: 'file-row' }, [
    fileTile(name),
    el('div', { className: 'file-text' }, [
      label,
      el('span', { className: 'file-meta', textContent: formatBytes(size) }),
    ]),
  ]);
