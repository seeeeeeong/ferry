import { formatBytes } from '@ferry/contract';

import { el } from '../lib/dom';
import { fileBadge } from '../lib/file-badge';

export const fileRow = (
  name: string,
  size: number,
  label: Node,
): HTMLLIElement =>
  el('li', { className: 'file-row' }, [
    el('span', { className: 'file-badge', textContent: fileBadge(name) }),
    label,
    el('span', { className: 'file-meta', textContent: formatBytes(size) }),
  ]);
