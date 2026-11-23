import {
  formatBytes,
  formatRate,
  type ReceivedFileDto,
} from '@localdrop/contract';

import { el } from '../../lib/dom';
import { formatDuration, remainingTime } from '../../lib/duration';

export interface UploadProgressView {
  readonly element: HTMLElement;
  start(totalBytes: number): void;
  update(loaded: number, total: number, bytesPerSecond: number): void;
  finish(saved: readonly ReceivedFileDto[], elapsedMs: number): void;
  fail(message: string): void;
}

const savedRow = (file: ReceivedFileDto): HTMLLIElement =>
  el('li', { className: 'file-row' }, [
    el('span', { className: 'file-name', textContent: file.name }),
    el('span', { className: 'file-meta', textContent: formatBytes(file.size) }),
  ]);

const summary = (
  saved: readonly ReceivedFileDto[],
  elapsedMs: number,
): string => {
  const bytes = saved.reduce((sum, file) => sum + file.size, 0);
  const files = saved.length === 1 ? '1 file' : `${saved.length} files`;
  return `Sent ${files}, ${formatBytes(bytes)} in ${formatDuration(elapsedMs)} (${formatRate(bytes, elapsedMs)})`;
};

export const createUploadProgress = (): UploadProgressView => {
  const fill = el('div', { className: 'progress-fill' });
  const status = el('p', { className: 'progress-status' });
  const saved = el('ul', { className: 'file-list' });
  const track = el('div', { className: 'progress-track', hidden: true }, [
    fill,
  ]);
  const element = el('div', { className: 'progress' }, [track, status, saved]);
  const setRatio = (ratio: number): void => {
    fill.style.transform = `scaleX(${Math.min(1, ratio)})`;
  };

  return {
    element,
    start(totalBytes) {
      track.hidden = false;
      element.dataset.state = 'running';
      setRatio(0);
      status.textContent = `Preparing ${formatBytes(totalBytes)}...`;
    },
    update(loaded, total, bytesPerSecond) {
      setRatio(total > 0 ? loaded / total : 0);
      status.textContent = `${formatBytes(loaded)} of ${formatBytes(total)} · ${formatBytes(bytesPerSecond)}/s · ${remainingTime(total - loaded, bytesPerSecond)} left`;
    },
    finish(files, elapsedMs) {
      element.dataset.state = 'done';
      setRatio(1);
      status.textContent = summary(files, elapsedMs);
      saved.prepend(...files.map(savedRow));
    },
    fail(message) {
      element.dataset.state = 'failed';
      status.textContent = message;
    },
  };
};
