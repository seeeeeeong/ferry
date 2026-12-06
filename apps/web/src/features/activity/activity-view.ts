import { fileTile } from '../../components/file-row';
import { FIND_ICON } from '../../components/icons';
import { el } from '../../lib/dom';

export interface ActivityAction {
  readonly label: string;
  readonly description: string;
  readonly reveal: boolean;
  readonly run: () => void;
}

export interface ActivityRowView {
  readonly key: string;
  readonly name: string;
  readonly tileName: string;
  readonly sub: string;
  readonly device: string;
  readonly size: string;
  readonly when: string;
  readonly live: boolean;
  readonly failed: boolean;
  readonly action: ActivityAction | undefined;
}

const actionButton = (
  action: ActivityAction,
  iconOnly: boolean,
): HTMLElement => {
  const button = el('button', {
    className: iconOnly ? 'act' : 'link',
    type: 'button',
    ariaLabel: action.description,
    title: action.description,
    ...(iconOnly ? { innerHTML: FIND_ICON } : { textContent: action.label }),
  });
  button.addEventListener('click', action.run);
  return button;
};

const listRow = (row: ActivityRowView): HTMLElement =>
  el('li', { className: 'item' }, [
    fileTile(row.tileName),
    el('div', { className: 'item-text' }, [
      el('span', {
        className: 'item-name',
        textContent: row.name,
        title: row.name,
      }),
      el('span', {
        className: row.failed ? 'item-sub danger' : 'item-sub',
        textContent: row.sub,
      }),
    ]),
    ...(row.action ? [actionButton(row.action, row.action.reveal)] : []),
  ]);

export const activityList = (
  rows: readonly ActivityRowView[],
): HTMLElement | undefined =>
  rows.length === 0
    ? undefined
    : el('section', { className: 'activity', ariaLabel: 'Activity' }, [
        el('h2', { className: 'sec-t', textContent: 'Activity' }),
        el('ul', { className: 'items' }, rows.map(listRow)),
      ]);

const cell = (text: string, className = ''): HTMLTableCellElement =>
  el('td', { className, textContent: text });

const tableRow = (row: ActivityRowView): HTMLTableRowElement => {
  const end = el('td', { className: 'end' });
  if (row.live) {
    end.textContent = 'Receiving';
  } else if (row.action) {
    end.append(actionButton(row.action, false));
  }
  return el('tr', { className: row.live ? 'live' : '' }, [
    el('td', { className: 'name' }, [
      fileTile(row.tileName),
      el('span', {
        className: 'item-name',
        textContent: row.name,
        title: row.name,
      }),
    ]),
    cell(row.device, row.failed ? 'danger' : ''),
    cell(row.size, 'num'),
    cell(row.live ? '' : row.when),
    end,
  ]);
};

export const activityTable = (
  rows: readonly ActivityRowView[],
): HTMLElement => {
  const head = el(
    'tr',
    {},
    ['Name', 'Device', 'Size', 'When', ''].map((title) =>
      el('th', { textContent: title }),
    ),
  );
  return el('section', { className: 'activity table', ariaLabel: 'Activity' }, [
    el('h2', { className: 'sec-t', textContent: 'Activity' }),
    rows.length === 0
      ? el('p', {
          className: 'empty',
          textContent: 'Nothing sent or received yet.',
        })
      : el('table', {}, [
          el('thead', {}, [head]),
          el('tbody', {}, rows.map(tableRow)),
        ]),
  ]);
};
