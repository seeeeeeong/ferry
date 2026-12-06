import { DEVICE_NAME_MAX_LENGTH, type DeviceDto } from '@ferry/contract';

import { el } from '../../lib/dom';

export interface SheetHandlers {
  readonly lastSeen: string;
  readonly onRename: (name: string) => void;
  readonly onForget: () => void;
}

const nameForm = (
  device: DeviceDto,
  handlers: SheetHandlers,
  close: () => void,
): HTMLFormElement => {
  const input = el('input', {
    className: 'sheet-input',
    value: device.name,
    maxLength: DEVICE_NAME_MAX_LENGTH,
    ariaLabel: 'Device name',
  });
  const form = el('form', { className: 'sheet-form' }, [
    input,
    el('button', {
      className: 'button',
      type: 'submit',
      textContent: 'Rename',
    }),
  ]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (name !== '' && name !== device.name) {
      handlers.onRename(name);
    }
    close();
  });
  return form;
};

export const openDeviceSheet = (
  device: DeviceDto,
  handlers: SheetHandlers,
): void => {
  const dialog = el('dialog', { className: 'sheet' });
  const close = (): void => {
    dialog.close();
    dialog.remove();
  };
  const forget = el('button', {
    className: 'button danger',
    type: 'button',
    textContent: 'Forget this device',
  });
  forget.addEventListener('click', () => {
    handlers.onForget();
    close();
  });
  dialog.append(
    el('h2', { className: 'sheet-title', textContent: device.name }),
    el('p', { className: 'hint', textContent: handlers.lastSeen }),
    nameForm(device, handlers, close),
    forget,
    el('p', {
      className: 'hint',
      textContent:
        'A forgotten device has to scan the QR code or be approved again.',
    }),
  );
  dialog.addEventListener('cancel', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      close();
    }
  });
  document.body.append(dialog);
  dialog.showModal();
};
