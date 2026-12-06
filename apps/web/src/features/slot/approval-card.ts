import type { DeviceDto } from '@ferry/contract';

import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';
import { button, card, head, titles } from './slot-parts';

export interface ApprovalActions {
  readonly onApprove: (id: string) => void;
  readonly onDecline: (id: string) => void;
}

const digits = (code: string): HTMLElement =>
  el(
    'p',
    {
      className: 'code num',
      ariaLabel: `Code ${code.replaceAll(/(\d)(?=\d)/g, '$1 ')}`,
    },
    Array.from(code, (digit) => el('span', { textContent: digit })),
  );

export const approvalCard = (
  device: DeviceDto,
  actions: ApprovalActions,
): HTMLElement =>
  card(
    'Connection request',
    [
      head([
        el('span', { className: 'badge', innerHTML: deviceIcon(device.kind) }),
        titles(
          `${device.name} wants to connect`,
          'Approve if the device shows the same code.',
        ),
      ]),
      digits(device.code ?? ''),
      el('div', { className: 'two' }, [
        button('Decline', 'btn', () => {
          actions.onDecline(device.id);
        }),
        button('Approve', 'btn primary', () => {
          actions.onApprove(device.id);
        }),
      ]),
    ],
    'approval',
  );
