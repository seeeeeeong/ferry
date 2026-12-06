import type { DeviceDto } from '@ferry/contract';

import { deviceIcon } from '../../components/device-icon';
import { el } from '../../lib/dom';

export interface ApprovalHandlers {
  readonly onApprove: (id: string) => void;
  readonly onDecline: (id: string) => void;
}

const codeDigits = (code: string): HTMLElement =>
  el(
    'p',
    { className: 'code', ariaLabel: `Code ${code}` },
    Array.from(code, (digit) => el('span', { textContent: digit })),
  );

const button = (label: string, className: string, onClick: () => void) => {
  const element = el('button', {
    className,
    type: 'button',
    textContent: label,
  });
  element.addEventListener('click', onClick);
  return element;
};

export const approvalCard = (
  pending: readonly DeviceDto[],
  handlers: ApprovalHandlers,
): HTMLElement | undefined => {
  const [first, ...others] = pending;
  if (!first) {
    return undefined;
  }
  const more =
    others.length > 0 ? ` (${String(others.length)} more waiting)` : '';
  return el('section', { className: 'panel ask', ariaLive: 'polite' }, [
    el('div', { className: 'ask-head' }, [
      el('span', { className: 'orb small', innerHTML: deviceIcon(first.kind) }),
      el('p', {
        className: 'title',
        textContent: `${first.name} wants to connect${more}`,
      }),
    ]),
    codeDigits(first.code ?? ''),
    el('p', {
      className: 'lead',
      textContent: 'Approve it if the phone shows the same code.',
    }),
    el('div', { className: 'row2' }, [
      button('Decline', 'btn', () => {
        handlers.onDecline(first.id);
      }),
      button('Approve', 'btn primary', () => {
        handlers.onApprove(first.id);
      }),
    ]),
  ]);
};
