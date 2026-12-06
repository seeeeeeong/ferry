import { formatBytes } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { CHECK_ICON, CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';
import { formatDuration } from '../../lib/duration';
import type { ReceivedBatch } from '../../lib/host-view';

export interface BatchHandlers {
  readonly from: string;
  readonly onReveal: (name: string) => void;
  readonly onClose: () => void;
}

const revealButton = (name: string, handlers: BatchHandlers) => {
  const button = el('button', {
    className: 'btn sm',
    type: 'button',
    textContent: 'Show in Finder',
    ariaLabel: `Show ${name} in Finder`,
  });
  button.addEventListener('click', () => {
    handlers.onReveal(name);
  });
  return button;
};

const summary = (batch: ReceivedBatch): string => {
  const bytes = batch.files.reduce((sum, file) => sum + file.size, 0);
  const longest = Math.max(...batch.files.map((file) => file.elapsedMs));
  return `${formatBytes(bytes)}, ${formatDuration(longest)}`;
};

const header = (batch: ReceivedBatch, handlers: BatchHandlers) => {
  const close = el('button', {
    className: 'icon-btn sm',
    type: 'button',
    ariaLabel: 'Close',
    innerHTML: CLOSE_ICON,
  });
  close.addEventListener('click', handlers.onClose);
  const count = batch.files.length;
  return el('div', { className: 'done-head' }, [
    el('span', { className: 'check', innerHTML: CHECK_ICON }),
    el('div', { className: 'grow' }, [
      el('p', {
        className: 'title',
        textContent: `Received ${String(count)} ${count === 1 ? 'file' : 'files'} from ${handlers.from}`,
      }),
      el('p', { className: 'lead num', textContent: summary(batch) }),
    ]),
    close,
  ]);
};

export const batchCard = (
  batch: ReceivedBatch,
  handlers: BatchHandlers,
): HTMLElement =>
  el('section', { className: 'panel' }, [
    header(batch, handlers),
    el(
      'ul',
      { className: 'files' },
      batch.files.map((file) =>
        el('li', { className: 'file done' }, [
          fileTile(file.name),
          el('span', {
            className: 'fname',
            textContent: file.name,
            title: file.name,
          }),
          revealButton(file.name, handlers),
          el('span', {
            className: 'fmeta num',
            textContent: formatBytes(file.size),
          }),
        ]),
      ),
    ),
  ]);
