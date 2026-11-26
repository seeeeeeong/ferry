import { formatBytes, formatRate, type ReceivedFileDto } from '@ferry/contract';

import { fileRow, fileTile } from '../../components/file-row';
import { DONE_ICON } from '../../components/icons';
import type { ProgressDial } from '../../components/progress-dial';
import { el, section } from '../../lib/dom';
import { formatDuration, remainingTime } from '../../lib/duration';
import { percentOf, ratioOf } from '../../lib/ratio';

export interface UploadProgressView {
  readonly element: HTMLElement;
  rest(destination: string): void;
  start(label: string, totalBytes: number): void;
  update(loaded: number, total: number, bytesPerSecond: number): void;
  finish(saved: readonly ReceivedFileDto[], elapsedMs: number): void;
  fail(message: string): void;
  onCancel(handler: () => void): void;
}

const CHOOSE_HINT = 'Tap to choose files';

const totalSize = (files: readonly ReceivedFileDto[]): number =>
  files.reduce((sum, file) => sum + file.size, 0);

const savedRow = (file: ReceivedFileDto): HTMLLIElement => {
  const row = fileRow(
    file.name,
    file.size,
    el('span', { className: 'file-name', textContent: file.name }),
  );
  row.append(el('span', { className: 'file-done', innerHTML: DONE_ICON }));
  return row;
};

const summary = (
  saved: readonly ReceivedFileDto[],
  elapsedMs: number,
): string => {
  const files = saved.length === 1 ? '1 file' : `${saved.length} files`;
  return `Sent ${files}, ${formatBytes(totalSize(saved))} in ${formatDuration(elapsedMs)}`;
};

class UploadProgress implements UploadProgressView {
  private readonly label = el('span', { className: 'file-name' });
  private readonly status = el('span', {
    className: 'file-meta progress-status',
    ariaLive: 'polite',
  });
  private readonly fill = el('div', { className: 'progress-fill' });
  private readonly cancel = el('button', {
    type: 'button',
    className: 'chip',
    textContent: 'Cancel',
  });
  private readonly current = el('li', { className: 'file-row progress' });
  private readonly currentList = el('ul', { className: 'file-list' }, [
    this.current,
  ]);
  private readonly saved = el('ul', { className: 'file-list' });
  private cancelHandler: () => void = () => undefined;
  private destination = 'Saved to your Mac';
  private started = false;
  private ratio = 0;
  readonly element = section('Sending to Mac', [this.currentList, this.saved]);

  constructor(private readonly dial: ProgressDial) {
    this.element.hidden = true;
    this.cancel.addEventListener('click', () => {
      this.cancelHandler();
    });
    this.showIdle();
  }

  onCancel(handler: () => void): void {
    this.cancelHandler = handler;
  }

  rest(destination: string): void {
    this.destination = destination;
    if (!this.started) {
      this.showIdle();
    }
  }

  start(label: string, totalBytes: number): void {
    this.started = true;
    this.element.hidden = false;
    this.label.textContent = label;
    this.currentList.hidden = false;
    this.current.replaceChildren(fileTile(label), this.body(), this.cancel);
    this.setState('running', 0);
    this.cancel.hidden = false;
    this.status.textContent = `Preparing ${formatBytes(totalBytes)}...`;
    this.showDial('running', 0, this.destination);
  }

  update(loaded: number, total: number, bytesPerSecond: number): void {
    const ratio = ratioOf(loaded, total);
    const left = remainingTime(total - loaded, bytesPerSecond);
    this.setState('running', ratio);
    this.status.textContent = `${formatBytes(loaded)} of ${formatBytes(total)}`;
    this.showDial(
      'running',
      ratio,
      `${formatBytes(bytesPerSecond)}/s · ${left} left`,
    );
  }

  finish(files: readonly ReceivedFileDto[], elapsedMs: number): void {
    this.currentList.hidden = true;
    this.saved.prepend(...files.map(savedRow));
    this.showDial(
      'done',
      1,
      `${summary(files, elapsedMs)} · ${formatRate(totalSize(files), elapsedMs)}`,
    );
  }

  fail(message: string): void {
    this.setState('failed', this.ratio);
    this.cancel.hidden = true;
    this.status.textContent = message;
    this.dial.show({
      state: 'failed',
      ratio: this.ratio,
      value: 'Failed',
      hint: CHOOSE_HINT,
      meta: message,
    });
  }

  private body(): HTMLElement {
    return el('div', { className: 'file-text' }, [
      this.label,
      this.status,
      el('div', { className: 'progress-track' }, [this.fill]),
    ]);
  }

  private setState(state: string, ratio: number): void {
    this.ratio = ratio;
    this.current.dataset.state = state;
    this.fill.style.transform = `scaleX(${ratio})`;
  }

  private showIdle(): void {
    this.dial.show({
      state: 'idle',
      ratio: 0,
      value: 'Choose files',
      hint: '',
      meta: this.destination,
    });
  }

  private showDial(
    state: 'running' | 'done',
    ratio: number,
    meta: string,
  ): void {
    this.dial.show({
      state,
      ratio,
      value: percentOf(ratio),
      hint: CHOOSE_HINT,
      meta,
    });
  }
}

export const createUploadProgress = (dial: ProgressDial): UploadProgressView =>
  new UploadProgress(dial);
