import { el, section } from '../../lib/dom';
import { errorMessage } from '../../lib/errors';

export interface TextDeps {
  readonly send: (text: string) => Promise<void>;
  readonly readMac: () => Promise<string>;
  readonly sendImage: (image: File) => Promise<void>;
}

const imageIn = (event: ClipboardEvent): File | undefined =>
  [...(event.clipboardData?.files ?? [])].find((file) =>
    file.type.startsWith('image/'),
  );

const button = (label: string, className: string): HTMLButtonElement =>
  el('button', { type: 'button', className, textContent: label });

class TextPanel {
  private readonly area = el('textarea', {
    className: 'text-area',
    rows: 4,
    placeholder: 'Type or paste text',
    ariaLabel: 'Text to send',
  });
  private readonly status = el('p', { className: 'hint', ariaLive: 'polite' });

  constructor(private readonly deps: TextDeps) {}

  render(): HTMLElement {
    const send = button('Send', 'pill primary');
    const fetchMac = button('Copy from Mac', 'pill');
    send.addEventListener('click', () => void this.report(this.sendToMac()));
    this.area.addEventListener('paste', (event) => {
      const image = imageIn(event);
      if (image) {
        event.preventDefault();
        void this.report(this.sendImage(image));
      }
    });
    fetchMac.addEventListener(
      'click',
      () => void this.report(this.copyFromMac()),
    );
    return section('Text', [
      this.area,
      el('div', { className: 'pill-row' }, [fetchMac, send]),
      this.status,
    ]);
  }

  private async report(outcome: Promise<string>): Promise<void> {
    this.status.textContent = await outcome.catch(errorMessage);
  }

  private async sendToMac(): Promise<string> {
    const text = this.area.value;
    if (text.trim() === '') {
      return 'Type or paste something first.';
    }
    await this.deps.send(text);
    return 'Copied to the Mac clipboard.';
  }

  private async sendImage(image: File): Promise<string> {
    this.status.textContent = 'Sending the image...';
    await this.deps.sendImage(image);
    return 'Copied the image to the Mac clipboard.';
  }

  private async copyFromMac(): Promise<string> {
    this.area.value = await this.deps.readMac();
    this.area.select();
    if (!window.isSecureContext) {
      return 'Got the Mac clipboard. It is selected, tap Copy.';
    }
    await navigator.clipboard.writeText(this.area.value);
    return 'Copied from the Mac clipboard.';
  }
}

export const mountText = (deps: TextDeps): HTMLElement =>
  new TextPanel(deps).render();
