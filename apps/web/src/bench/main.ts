import '../styles.css';

import { formatBytes } from '@ferry/contract';

import { measureDownload, measureUpload } from '../api/bench-client';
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

const start = (root: HTMLElement): void => {
  const size = sizePicker();
  const results = el('ul', { className: 'file-list' });
  const status = el('p', { className: 'hint', ariaLive: 'polite' });
  const button = (label: string, run: Run): HTMLButtonElement => {
    const element = el('button', {
      type: 'button',
      className: 'button primary',
      textContent: label,
    });
    element.addEventListener('click', () => {
      const bytes = Number(size.value);
      status.textContent = `Measuring ${label}...`;
      run(bytes, () => performance.now())
        .then((elapsedMs) => {
          const line = summary(label, bytes, elapsedMs);
          results.prepend(
            el('li', { className: 'file-row', textContent: line }),
          );
          status.textContent = 'Done. The Mac saved this run too.';
        })
        .catch((error: unknown) => {
          status.textContent = errorMessage(error);
        });
    });
    return element;
  };
  root.append(
    section('Speed test', [
      size,
      el('div', { className: 'button-row' }, [
        button('Phone to Mac', measureUpload),
        button('Mac to phone', measureDownload),
      ]),
      status,
      results,
    ]),
  );
};

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  start(root);
}
