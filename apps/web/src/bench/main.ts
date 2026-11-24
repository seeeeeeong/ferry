import '../styles.css';

import { formatBytes } from '@ferry/contract';

import {
  measureChecksum,
  measureDownload,
  measureUpload,
} from '../api/bench-client';
import { el, section } from '../lib/dom';
import { formatDuration } from '../lib/duration';
import { errorMessage } from '../lib/errors';

type Run = (bytes: number, now: () => number) => Promise<number>;

const MEGABYTE = 1_000_000;
const SIZES_MB = [64, 256, 512];
const BITS_PER_BYTE = 8;
const MS_PER_SECOND = 1000;
const BITS_PER_MEGABIT = 1_000_000;

const megabits = (bytes: number, elapsedMs: number): string =>
  (
    (bytes * BITS_PER_BYTE * MS_PER_SECOND) /
    elapsedMs /
    BITS_PER_MEGABIT
  ).toFixed(0);

const sizePicker = (): HTMLSelectElement =>
  el(
    'select',
    { className: 'text-area', ariaLabel: 'Test size' },
    SIZES_MB.map((size) =>
      el('option', {
        value: String(size * MEGABYTE),
        textContent: `${String(size)} MB`,
        selected: size === SIZES_MB[1],
      }),
    ),
  );

const summary = (label: string, bytes: number, elapsedMs: number): string =>
  `${label} · ${formatBytes(bytes)} · ${megabits(bytes, elapsedMs)} Mbps · ${formatDuration(elapsedMs)}`;

interface BenchView {
  readonly size: HTMLSelectElement;
  readonly report: (text: string) => void;
  readonly add: (line: string) => void;
}

const runButton = (
  view: BenchView,
  label: string,
  run: Run,
): HTMLButtonElement => {
  const element = el('button', {
    type: 'button',
    className: 'button primary',
    textContent: label,
  });
  element.addEventListener('click', () => {
    const bytes = Number(view.size.value);
    view.report(`Measuring ${label}...`);
    run(bytes, () => performance.now())
      .then((elapsedMs) => {
        view.add(summary(label, bytes, elapsedMs));
        view.report('Done.');
      })
      .catch((error: unknown) => {
        view.report(errorMessage(error));
      });
  });
  return element;
};

const start = (root: HTMLElement): void => {
  const status = el('p', { className: 'hint', ariaLive: 'polite' });
  const results = el('ul', { className: 'file-list' });
  const view: BenchView = {
    size: sizePicker(),
    report: (text) => {
      status.textContent = text;
    },
    add: (line) => {
      results.prepend(el('li', { className: 'file-row', textContent: line }));
    },
  };
  root.append(
    section('Speed test', [
      view.size,
      el('div', { className: 'button-row' }, [
        runButton(view, 'Phone to Mac', measureUpload),
        runButton(view, 'Mac to phone', measureDownload),
      ]),
      runButton(view, 'Checksum speed', measureChecksum),
      el('p', {
        className: 'hint',
        textContent:
          'Network runs are also saved on the Mac. Checksum speed stays on the phone.',
      }),
      status,
      results,
    ]),
  );
};

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  start(root);
}
