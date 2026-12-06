import { FOLDER_ICON, PLUS_ICON, QR_ICON } from '../components/icons';
import { el } from '../lib/dom';

export interface HostPage {
  readonly root: HTMLElement;
  readonly chooseButton: HTMLButtonElement;
  readonly connectButton: HTMLButtonElement;
  readonly side: HTMLElement;
  readonly slot: HTMLElement;
  readonly hint: HTMLElement;
  readonly devices: HTMLElement;
  readonly activity: HTMLElement;
  readonly folderPath: HTMLElement;
  readonly live: HTMLElement;
  readonly picker: HTMLInputElement;
}

const header = () => {
  const chooseButton = el('button', {
    className: 'hbtn',
    type: 'button',
    title: 'Choose files to send',
    innerHTML: `${PLUS_ICON}<span>Choose files</span>`,
  });
  const connectButton = el('button', {
    className: 'hbtn icon',
    type: 'button',
    ariaLabel: 'Connect another device',
    title: 'Connect another device',
    innerHTML: QR_ICON,
  });
  const element = el('header', { className: 'hd' }, [
    el('h1', { className: 'wordmark', textContent: 'ferry' }),
    chooseButton,
    connectButton,
  ]);
  return { element, chooseButton, connectButton };
};

const footer = () => {
  const folderPath = el('b');
  const element = el('footer', { className: 'bf' }, [
    el('span', { className: 'bf-icon', innerHTML: FOLDER_ICON }),
    el('span', {}, ['Saving to ', folderPath]),
    el('span', { className: 'bf-hint' }, [
      'Set with ',
      el('code', { textContent: 'ferry --dir <path>' }),
    ]),
    el('span', { className: 'grow' }),
    el('span', {
      className: 'bf-hint',
      textContent: 'Phones open ferry.local',
    }),
  ]);
  return { element, folderPath };
};

export const createHostPage = (): HostPage => {
  const top = header();
  const bottom = footer();
  const side = el('nav', { className: 'side', ariaLabel: 'Devices' });
  const slot = el('div', { className: 'slot' });
  const hint = el('p', { className: 'drop-hint', role: 'status' });
  const devices = el('div', { className: 'devices' });
  const activity = el('div', { className: 'activity-area' });
  const live = el('p', { className: 'visually-hidden', ariaLive: 'polite' });
  const picker = el('input', { type: 'file', multiple: true, hidden: true });
  const root = el('main', { className: 'pop' }, [
    top.element,
    el('div', { className: 'layout' }, [
      side,
      el('div', { className: 'main' }, [slot, hint, devices, activity]),
    ]),
    bottom.element,
    live,
    picker,
  ]);
  return {
    root,
    chooseButton: top.chooseButton,
    connectButton: top.connectButton,
    side,
    slot,
    hint,
    devices,
    activity,
    folderPath: bottom.folderPath,
    live,
    picker,
  };
};
