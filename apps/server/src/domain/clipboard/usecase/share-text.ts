import type { Clipboard } from '../port/clipboard.js';

export class ShareText {
  constructor(private readonly clipboard: Clipboard) {}

  execute(): Promise<string> {
    return this.clipboard.read();
  }
}
