import { formatBytes } from '@localdrop/contract';

import { el } from './dom';
import { fileBadge } from './file-badge';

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
