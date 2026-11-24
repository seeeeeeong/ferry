import { formatBytes, formatRate, type ReceivedFileDto } from '@ferry/contract';

import { fileRow } from '../../components/file-row';
import { el } from '../../lib/dom';
import { formatDuration, remainingTime } from '../../lib/duration';

export interface UploadProgressView {
  readonly element: HTMLElement;
  start(label: string, totalBytes: number): void;
  update(loaded: number, total: number, bytesPerSecond: number): void;
  finish(saved: readonly ReceivedFileDto[], elapsedMs: number): void;
  fail(message: string): void;
  onCancel(handler: () => void): void;
}

const totalSize = (files: readonly ReceivedFileDto[]): number =>
  files.reduce((sum, file) => sum + file.size, 0);

const savedRow = (file: ReceivedFileDto): HTMLLIElement =>
  fileRow(
    file.name,
    file.size,
    el('span', { className: 'file-name', textContent: file.name }),
  );

const summary = (
  saved: readonly ReceivedFileDto[],
  elapsedMs: number,
): string => {
  const files = saved.length === 1 ? '1 file' : `${saved.length} files`;
  return `Sent ${files}, ${formatBytes(totalSize(saved))} in ${formatDuration(elapsedMs)}`;
};

class UploadProgress implements UploadProgressView {
  private readonly label = el('span', { className: 'progress-label' });
  private readonly speed = el('span', { className: 'progress-speed' });
  private readonly head = el('div', { className: 'progress-head' });
  private readonly fill = el('div', { className: 'progress-fill' });
  private readonly track = el(
    'div',
    { className: 'progress-track', hidden: true },
    [this.fill],
  );
  private readonly status = el('p', { className: 'progress-status' });
  private readonly saved = el('ul', { className: 'file-list' });
  private readonly cancel = el('button', {
    type: 'button',
    className: 'button',
    textContent: 'Cancel',
    hidden: true,
  });
  private cancelHandler: () => void = () => undefined;
  readonly element = el('div', { className: 'progress' }, [
    this.head,
    this.track,
    this.status,
    this.cancel,
    this.saved,
  ]);

  constructor() {
    this.cancel.addEventListener('click', () => {
      this.cancelHandler();
    });
  }

  onCancel(handler: () => void): void {
    this.cancelHandler = handler;
  }

  start(label: string, totalBytes: number): void {
    this.head.replaceChildren(this.label, this.speed);
    this.label.textContent = label;
    this.speed.textContent = '';
    this.track.hidden = false;
    this.element.dataset.state = 'running';
    this.cancel.hidden = false;
    this.setRatio(0);
    this.status.textContent = `Preparing ${formatBytes(totalBytes)}...`;
  }

  update(loaded: number, total: number, bytesPerSecond: number): void {
    this.setRatio(total > 0 ? loaded / total : 0);
    this.speed.textContent = `${formatBytes(bytesPerSecond)}/s`;
    this.status.textContent = `${formatBytes(loaded)} of ${formatBytes(total)} · ${remainingTime(total - loaded, bytesPerSecond)} left`;
  }

  finish(files: readonly ReceivedFileDto[], elapsedMs: number): void {
    this.element.dataset.state = 'done';
    this.cancel.hidden = true;
    this.setRatio(1);
    this.speed.textContent = formatRate(totalSize(files), elapsedMs);
    this.status.textContent = summary(files, elapsedMs);
    this.saved.prepend(...files.map(savedRow));
  }

  fail(message: string): void {
    this.element.dataset.state = 'failed';
    this.cancel.hidden = true;
    this.status.textContent = message;
  }

  private setRatio(ratio: number): void {
    this.fill.style.transform = `scaleX(${Math.min(1, ratio)})`;
  }
}

export const createUploadProgress = (): UploadProgressView =>
  new UploadProgress();
