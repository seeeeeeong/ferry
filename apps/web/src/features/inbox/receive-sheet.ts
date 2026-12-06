import { downloadPath, type OutboxItemDto } from '@ferry/contract';

import { fileRow } from '../../components/file-row';
import { el } from '../../lib/dom';

export interface ReceiveSheet {
  readonly element: HTMLDialogElement;
  show(items: readonly OutboxItemDto[]): void;
}

const CLOSE_AFTER_SAVE_MS = 900;

const count = (n: number): string =>
  n === 1 ? '1 file' : `${String(n)} files`;

const titleOf = (items: readonly OutboxItemDto[]): string => {
  const [only] = items;
  return items.length === 1 && only
    ? `Your Mac sent ${only.name}`
    : `Your Mac sent ${count(items.length)}`;
};

const saveLink = (
  item: OutboxItemDto,
  className: string,
  onSave: (id: string) => void,
): HTMLAnchorElement => {
  const link = el('a', {
    className,
    href: downloadPath(item.id),
    download: item.name,
    ariaLabel: `Save ${item.name}`,
    textContent: 'Save',
  });
  link.addEventListener('click', () => {
    link.textContent = 'Saved';
    link.classList.add('saved');
    onSave(item.id);
  });
  return link;
};

const rows = (
  items: readonly OutboxItemDto[],
  onSave: (id: string) => void,
): HTMLLIElement[] =>
  items.map((item) => {
    const label = el('span', {
      className: 'file-name',
      textContent: item.name,
    });
    const row = fileRow(item.name, item.size, label);
    if (items.length > 1) {
      row.append(saveLink(item, 'pill', onSave));
    }
    return row;
  });

const actionButtons = (
  items: readonly OutboxItemDto[],
  later: HTMLButtonElement,
  onSave: (id: string) => void,
): HTMLElement[] => {
  const [only] = items;
  return items.length === 1 && only
    ? [saveLink(only, 'button primary', onSave), later]
    : [later];
};

const sheetParts = () => {
  const title = el('h2', { className: 'receive-title' });
  const list = el('ul', { className: 'file-list receive-list' });
  const actions = el('div', { className: 'receive-actions' });
  const later = el('button', {
    className: 'button secondary',
    type: 'button',
    textContent: 'Later',
  });
  const element = el('dialog', { className: 'receive' }, [
    title,
    el('p', {
      className: 'hint',
      textContent: 'Save to keep it on this phone.',
    }),
    list,
    actions,
  ]);
  return { element, title, list, actions, later };
};

const closeOpen = (dialog: HTMLDialogElement): void => {
  if (dialog.open) {
    dialog.close();
  }
};

export const createReceiveSheet = (
  onClose: (ids: readonly string[]) => void,
): ReceiveSheet => {
  const { element, title, list, actions, later } = sheetParts();
  const state = { shown: [] as OutboxItemDto[], saved: new Set<string>() };
  const close = (): void => {
    closeOpen(element);
  };
  const onSave = (id: string): void => {
    state.saved.add(id);
    if (state.shown.every((item) => state.saved.has(item.id))) {
      setTimeout(close, CLOSE_AFTER_SAVE_MS);
    }
  };
  later.addEventListener('click', close);
  element.addEventListener('close', () => {
    onClose(state.shown.map((item) => item.id));
    state.shown = [];
    state.saved.clear();
  });
  return {
    element,
    show(items) {
      const fresh = items.filter(
        (item) => !state.shown.some((each) => each.id === item.id),
      );
      if (fresh.length === 0) {
        return;
      }
      state.shown = [...state.shown, ...fresh];
      title.textContent = titleOf(state.shown);
      list.replaceChildren(...rows(state.shown, onSave));
      actions.replaceChildren(...actionButtons(state.shown, later, onSave));
      if (!element.open) {
        element.showModal();
      }
    },
  };
};
