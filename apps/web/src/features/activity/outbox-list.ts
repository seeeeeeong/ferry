import { formatBytes, type HostOutboxItemDto } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { CLOSE_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

export interface OutboxHandlers {
  readonly nameOf: (deviceId: string) => string;
  readonly onWithdraw: (id: string) => void;
}

const audience = (
  item: HostOutboxItemDto,
  handlers: OutboxHandlers,
): string => {
  const to =
    item.target === undefined ? 'Any device' : handlers.nameOf(item.target);
  const received = item.receivedBy.map(handlers.nameOf);
  return received.length > 0 ? `${to}, received by ${received.join(', ')}` : to;
};

const itemRow = (item: HostOutboxItemDto, handlers: OutboxHandlers) => {
  const withdraw = el('button', {
    className: 'icon-btn sm',
    type: 'button',
    ariaLabel: `Stop offering ${item.name}`,
    title: 'Stop offering',
    innerHTML: CLOSE_ICON,
  });
  withdraw.addEventListener('click', () => {
    handlers.onWithdraw(item.id);
  });
  return el('li', { className: 'file' }, [
    fileTile(item.name),
    el('span', {
      className: 'fname',
      textContent: item.name,
      title: item.name,
    }),
    withdraw,
    el('span', {
      className: 'fmeta num',
      textContent: `${formatBytes(item.size)}, ${audience(item, handlers)}`,
    }),
  ]);
};

export const outboxList = (
  items: readonly HostOutboxItemDto[],
  handlers: OutboxHandlers,
): HTMLElement | undefined =>
  items.length === 0
    ? undefined
    : el('section', { className: 'panel' }, [
        el('p', { className: 'sum' }, [
          el('b', { textContent: 'Offered from this Mac' }),
        ]),
        el(
          'ul',
          { className: 'files' },
          items.toReversed().map((item) => itemRow(item, handlers)),
        ),
      ]);
