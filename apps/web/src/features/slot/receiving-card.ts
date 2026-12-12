import { formatBytes } from '@skiff/contract';

import { fileTile } from '../../components/file-row';
import { CHECK_ICON } from '../../components/icons';
import { el } from '../../lib/dom';
import type { ReceivingGroup } from '../../lib/host-view';
import { ratioOf } from '../../lib/ratio';
import { card, head, titles } from './slot-parts';

export interface ReceivingLabels {
  readonly from: string;
  readonly speed: string;
  readonly remaining: string;
}

const fileLine = (file: ReceivingGroup['files'][number]): HTMLElement => {
  const done = file.receivedBytes >= file.totalBytes;
  return el('div', { className: 'f' }, [
    fileTile(file.name),
    el('span', {
      className: 'f-name',
      textContent: file.name,
      title: file.name,
    }),
    done
      ? el('span', {
          className: 'f-ok',
          innerHTML: CHECK_ICON,
          ariaLabel: 'Received',
        })
      : el('span', { className: 'f-state', textContent: 'Receiving' }),
  ]);
};

const progressBar = (ratio: number): HTMLElement => {
  const fill = el('i');
  fill.style.width = `${String(ratio * 100)}%`;
  const bar = el('div', { className: 'bar', ariaLabel: 'Progress' }, [fill]);
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  return bar;
};

const bytesLine = (group: ReceivingGroup, speed: string): string => {
  const bytes = `${formatBytes(group.receivedBytes)} of ${formatBytes(group.totalBytes)}`;
  return speed === '' ? bytes : `${bytes}, ${speed}`;
};

export const receivingCard = (
  group: ReceivingGroup,
  labels: ReceivingLabels,
): HTMLElement => {
  const count = group.files.length;
  return card(
    `Receiving from ${labels.from}`,
    [
      head([
        titles(
          `Receiving ${String(count)} ${count === 1 ? 'file' : 'files'} from ${labels.from}`,
        ),
      ]),
      progressBar(ratioOf(group.receivedBytes, group.totalBytes)),
      el('div', { className: 'c-meta num' }, [
        el('span', { textContent: bytesLine(group, labels.speed) }),
        el('span', { textContent: labels.remaining }),
      ]),
      ...group.files.map(fileLine),
    ],
    'receiving',
  );
};
