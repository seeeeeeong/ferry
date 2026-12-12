import type { DeviceDto } from '@skiff/contract';

import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';
import { button, card, head, titles } from './slot-parts';

export interface DuplicateActions {
  readonly onSame: (fresh: DeviceDto, old: DeviceDto) => void;
  readonly onKeepBoth: (fresh: DeviceDto) => void;
}

export const duplicateCard = (
  fresh: DeviceDto,
  old: DeviceDto,
  actions: DuplicateActions,
): HTMLElement =>
  card(
    'Same phone?',
    [
      head([
        el('span', { className: 'badge', innerHTML: deviceIcon(fresh.kind) }),
        titles(
          `Is ${fresh.name} the same phone as ${old.name}?`,
          'A phone that joins from a new address can show up twice.',
        ),
      ]),
      el('div', { className: 'two' }, [
        button('Keep both', 'btn', () => {
          actions.onKeepBoth(fresh);
        }),
        button('Same phone', 'btn primary', () => {
          actions.onSame(fresh, old);
        }),
      ]),
    ],
    'duplicate',
  );
