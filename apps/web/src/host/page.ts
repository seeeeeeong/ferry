import { FOLDER_ICON, QR_ICON, SETTINGS_ICON } from '../components/icons';
import { el } from '../lib/dom';

export interface HostPage {
  readonly root: HTMLElement;
  readonly head: HTMLElement;
  readonly radarSlot: HTMLElement;
  readonly body: HTMLElement;
  readonly notice: HTMLElement;
  readonly live: HTMLElement;
  readonly otherButton: HTMLButtonElement;
  readonly otherSlot: HTMLElement;
  readonly settingsButton: HTMLButtonElement;
  readonly folderPath: HTMLElement;
  readonly folderButton: HTMLButtonElement;
  readonly picker: HTMLInputElement;
}

const header = () => {
  const otherButton = el('button', {
    className: 'pill-btn',
    type: 'button',
    innerHTML: `${QR_ICON}<span>Connect another device</span>`,
  });
  otherButton.setAttribute('aria-expanded', 'false');
  const settingsButton = el('button', {
    className: 'icon-btn sm',
    type: 'button',
    ariaLabel: 'Settings',
    title: 'Settings',
    innerHTML: SETTINGS_ICON,
  });
  const otherSlot = el('div');
  const head = el('header', { className: 'pop-head' }, [
    el('h1', { className: 'wordmark', textContent: 'ferry' }),
    otherButton,
    settingsButton,
    otherSlot,
  ]);
  return { head, otherButton, settingsButton, otherSlot };
};

const footer = () => {
  const folderPath = el('span', { className: 'path' });
  const folderButton = el('button', {
    className: 'link',
    type: 'button',
    textContent: 'Change',
  });
  const element = el('footer', { className: 'pop-foot' }, [
    el('span', { className: 'foot-icon', innerHTML: FOLDER_ICON }),
    el('span', { className: 'lbl', textContent: 'Receive folder' }),
    folderPath,
    folderButton,
  ]);
  return { element, folderPath, folderButton };
};

export const createHostPage = (): HostPage => {
  const top = header();
  const bottom = footer();
  const radarSlot = el('div', { className: 'radar-slot' });
  const body = el('div', { className: 'pop-body' });
  const notice = el('p', { className: 'notice', role: 'status' });
  const live = el('p', { className: 'visually-hidden', ariaLive: 'polite' });
  const picker = el('input', { type: 'file', multiple: true, hidden: true });
  const root = el('main', { className: 'pop' }, [
    top.head,
    radarSlot,
    notice,
    body,
    bottom.element,
    live,
    picker,
  ]);
  return {
    root,
    ...top,
    radarSlot,
    body,
    notice,
    live,
    folderPath: bottom.folderPath,
    folderButton: bottom.folderButton,
    picker,
  };
};
