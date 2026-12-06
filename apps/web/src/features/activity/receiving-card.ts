import { formatBytes } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { el } from '../../lib/dom';
import type { ReceivingGroup } from '../../lib/host-view';
import { percentOf, ratioOf } from '../../lib/ratio';

export interface ReceivingLabels {
  readonly from: string;
  readonly speed: string;
  readonly remaining: string;
}

const fileLine = (file: ReceivingGroup['files'][number]): HTMLLIElement => {
  const fill = el('i');
  fill.style.setProperty(
    '--p',
    String(ratioOf(file.receivedBytes, file.totalBytes)),
  );
  const waiting = file.receivedBytes === 0;
  return el('li', { className: 'file' }, [
    fileTile(file.name),
    el('span', {
      className: 'fname',
      textContent: file.name,
      title: file.name,
    }),
    el('span', {
      className: 'pct num',
      textContent: percentOf(ratioOf(file.receivedBytes, file.totalBytes)),
    }),
    el('span', { className: 'bar-t' }, [fill]),
    el('span', {
      className: 'fmeta num',
      textContent: waiting
        ? `${formatBytes(file.totalBytes)}, waiting`
        : `${formatBytes(file.receivedBytes)} of ${formatBytes(file.totalBytes)}`,
    }),
  ]);
};

export const receivingCard = (
  group: ReceivingGroup,
  labels: ReceivingLabels,
): HTMLElement =>
  el('section', { className: 'panel' }, [
    el('div', { className: 'sum' }, [
      el('b', { textContent: `Receiving from ${labels.from}` }),
      el('span', {
        className: 'num',
        textContent: `${formatBytes(group.receivedBytes)} of ${formatBytes(group.totalBytes)}`,
      }),
    ]),
    el('ul', { className: 'files' }, group.files.map(fileLine)),
    el('div', { className: 'sum num' }, [
      el('span', { textContent: labels.speed }),
      el('span', { textContent: labels.remaining }),
    ]),
  ]);
