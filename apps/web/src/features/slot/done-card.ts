import { formatBytes } from '@skiff/contract';

import { fileTile } from '../../components/file-row';
import { CHECK_ICON, CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';
import { formatDuration } from '../../lib/duration';
import type { ReceivedBatch } from '../../lib/host-view';
import { button, card, head, titles } from './slot-parts';

export interface DoneActions {
  readonly from: string;
  readonly onReveal: (name: string) => void;
  readonly onDismiss: () => void;
}

const summary = (batch: ReceivedBatch): string => {
  const bytes = batch.files.reduce((sum, file) => sum + file.size, 0);
  const longest = Math.max(...batch.files.map((file) => file.elapsedMs));
  return `${formatBytes(bytes)} in ${formatDuration(longest)}`;
};

export const doneCard = (
  batch: ReceivedBatch,
  actions: DoneActions,
): HTMLElement => {
  const count = batch.files.length;
  const dismiss = el('button', {
    className: 'icon-btn',
    type: 'button',
    ariaLabel: 'Dismiss',
    innerHTML: CLOSE_ICON,
  });
  dismiss.addEventListener('click', actions.onDismiss);
  return card(
    'Received',
    [
      head([
        el('span', { className: 'badge ok', innerHTML: CHECK_ICON }),
        titles(
          `Received ${String(count)} ${count === 1 ? 'file' : 'files'} from ${actions.from}`,
          summary(batch),
        ),
        dismiss,
      ]),
      ...batch.files.map((file) =>
        el('div', { className: 'f' }, [
          fileTile(file.name),
          el('span', {
            className: 'f-name',
            textContent: file.name,
            title: file.name,
          }),
          button('Show in Finder', 'btn small', () => {
            actions.onReveal(file.name);
          }),
        ]),
      ),
    ],
    'done',
  );
};
