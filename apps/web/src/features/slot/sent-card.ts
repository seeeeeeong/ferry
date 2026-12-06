import type { HostOutboxItemDto } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { CHECK_ICON, CLOSE_ICON, SEND_ICON } from '../../components/icons';
import { el } from '../../lib/dom';
import { card, head, titles } from './slot-parts';

export interface SentLabels {
  readonly to: string;
  readonly allSaved: boolean;
  readonly reachable: boolean;
  readonly isSaved: (item: HostOutboxItemDto) => boolean;
  readonly onDismiss: () => void;
}

const count = (n: number): string =>
  n === 1 ? '1 file' : `${String(n)} files`;

const line = (
  item: HostOutboxItemDto,
  saved: boolean,
  waiting: string,
): HTMLElement =>
  el('div', { className: 'f' }, [
    fileTile(item.name),
    el('span', {
      className: 'f-name',
      textContent: item.name,
      title: item.name,
    }),
    saved
      ? el('span', {
          className: 'f-ok',
          innerHTML: CHECK_ICON,
          ariaLabel: 'Saved',
        })
      : el('span', { className: 'f-state', textContent: waiting }),
  ]);

const noteOf = (labels: SentLabels, many: boolean): string => {
  const them = many ? 'them' : 'it';
  if (labels.allSaved) {
    return `${labels.to} saved ${them}.`;
  }
  return labels.reachable
    ? `Asked ${labels.to} to save ${them}.`
    : `${labels.to} gets ${them} the next time it opens ferry.`;
};

export const sentCard = (
  items: readonly HostOutboxItemDto[],
  labels: SentLabels,
): HTMLElement => {
  const dismiss = el('button', {
    className: 'icon-btn',
    type: 'button',
    ariaLabel: 'Dismiss',
    innerHTML: CLOSE_ICON,
  });
  dismiss.addEventListener('click', labels.onDismiss);
  const badge = el('span', {
    className: labels.allSaved ? 'badge ok' : 'badge',
    innerHTML: labels.allSaved ? CHECK_ICON : SEND_ICON,
  });
  return card(
    `Sent to ${labels.to}`,
    [
      head([
        badge,
        titles(
          `Sent ${count(items.length)} to ${labels.to}`,
          noteOf(labels, items.length > 1),
        ),
        dismiss,
      ]),
      ...items.map((item) =>
        line(item, labels.isSaved(item), labels.reachable ? 'Asked' : 'Queued'),
      ),
    ],
    'sent',
  );
};
