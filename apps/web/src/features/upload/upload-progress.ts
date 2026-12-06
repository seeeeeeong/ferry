import { formatBytes, type ReceivedFileDto } from '@ferry/contract';

import { fileTile } from '../../components/file-row';
import { CHECK_ICON } from '../../components/icons';
import type { MacHero } from '../../components/mac-hero';
import { el } from '../../lib/dom';
import { formatDuration, remainingTime } from '../../lib/duration';
import { ratioOf } from '../../lib/ratio';

export interface UploadProgressView {
  readonly element: HTMLElement;
  rest(destination: string): void;
  start(files: readonly File[]): void;
  update(loaded: number, total: number, bytesPerSecond: number): void;
  finish(saved: readonly ReceivedFileDto[], elapsedMs: number): void;
  fail(message: string): void;
  onCancel(handler: () => void): void;
}

const CHOOSE = 'Tap to choose files';

const count = (n: number): string =>
  n === 1 ? '1 file' : `${String(n)} files`;

const row = (name: string, done: boolean): HTMLLIElement =>
  el('li', { className: 'send-row' }, [
    fileTile(name),
    el('span', { className: 'send-name', textContent: name, title: name }),
    done
      ? el('span', {
          className: 'send-ok',
          innerHTML: CHECK_ICON,
          ariaLabel: 'Sent',
        })
      : el('span', { className: 'send-state', textContent: 'Sending' }),
  ]);

class UploadProgress implements UploadProgressView {
  private readonly rows = el('ul', { className: 'send-rows' });
  private readonly cancel = el('button', {
    type: 'button',
    className: 'link',
    textContent: 'Cancel',
  });
  private cancelHandler: () => void = () => undefined;
  private destination = 'Saves to your Mac.';
  private files: readonly File[] = [];
  private ratio = 0;
  readonly element = el('div', { className: 'send-stack' }, [this.rows]);

  constructor(private readonly hero: MacHero) {
    this.rows.hidden = true;
    this.cancel.addEventListener('click', () => {
      this.cancelHandler();
    });
    this.showRest();
  }

  onCancel(handler: () => void): void {
    this.cancelHandler = handler;
  }

  rest(destination: string): void {
    this.destination = destination;
    if (this.files.length === 0) {
      this.showRest();
    }
  }

  start(files: readonly File[]): void {
    this.files = files;
    this.ratio = 0;
    this.rows.hidden = false;
    this.rows.replaceChildren(...files.map((file) => row(file.name, false)));
    this.hero.extra.replaceChildren(this.cancel);
    const total = files.reduce((sum, file) => sum + file.size, 0);
    this.hero.show({
      state: 'sending',
      title: `Sending ${count(files.length)}`,
      notes: [`0 B of ${formatBytes(total)}`],
      ratio: 0,
    });
  }

  update(loaded: number, total: number, bytesPerSecond: number): void {
    this.ratio = ratioOf(loaded, total);
    const speed =
      bytesPerSecond > 0 ? `, ${formatBytes(bytesPerSecond)}/s` : '';
    const left =
      bytesPerSecond > 0
        ? [`About ${remainingTime(total - loaded, bytesPerSecond)} left`]
        : [];
    this.hero.show({
      state: 'sending',
      title: `Sending ${count(this.files.length)}`,
      notes: [
        `${formatBytes(loaded)} of ${formatBytes(total)}${speed}`,
        ...left,
      ],
      ratio: this.ratio,
    });
  }

  finish(saved: readonly ReceivedFileDto[], elapsedMs: number): void {
    const bytes = saved.reduce((sum, file) => sum + file.size, 0);
    this.rows.replaceChildren(...saved.map((file) => row(file.name, true)));
    const more = el('label', {
      className: 'button secondary',
      htmlFor: 'upload-input',
      textContent: 'Send more',
    });
    this.hero.extra.replaceChildren(more);
    this.hero.show({
      state: 'sent',
      title: `Sent ${count(saved.length)}`,
      notes: [`${formatBytes(bytes)} in ${formatDuration(elapsedMs)}`],
      ratio: 1,
    });
    this.files = [];
  }

  fail(message: string): void {
    this.hero.extra.replaceChildren();
    this.hero.show({
      state: 'failed',
      title: 'Not sent',
      notes: [message, 'Tap to try again.'],
      ratio: this.ratio,
    });
    this.files = [];
  }

  private showRest(): void {
    this.hero.extra.replaceChildren();
    this.hero.show({ state: 'rest', title: CHOOSE, notes: [this.destination] });
  }
}

export const createUploadProgress = (hero: MacHero): UploadProgressView =>
  new UploadProgress(hero);
