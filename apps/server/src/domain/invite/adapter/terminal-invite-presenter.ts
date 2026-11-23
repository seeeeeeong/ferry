import QRCode from 'qrcode';

import type { InviteView } from '../model/invite-view.js';
import type { InvitePresenter } from '../port/invite-presenter.js';

const timeOf = (date: Date): string =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export class TerminalInvitePresenter implements InvitePresenter {
  constructor(
    private readonly write: (text: string) => void = (text) =>
      process.stdout.write(text),
  ) {}

  async show(view: InviteView): Promise<void> {
    const qr = await QRCode.toString(view.url, {
      type: 'terminal',
      small: true,
    });
    const lines = [
      '',
      qr,
      'Scan with your phone, or open:',
      `  ${view.url}`,
      `Network ${view.interfaceName} (${view.address}), link expires at ${timeOf(view.expiresAt)}`,
      ...(view.alternatives.length > 0
        ? [`Other addresses: ${view.alternatives.join(', ')}`]
        : []),
      '',
    ];
    this.write(lines.join('\n'));
  }

  showUnavailable(reason: string): Promise<void> {
    this.write(`\n${reason} Waiting for one...\n`);
    return Promise.resolve();
  }
}
