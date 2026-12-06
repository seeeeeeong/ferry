import type { ClipboardEvents } from '../port/clipboard-events.js';
import type { Clipboard } from '../port/clipboard.js';

export interface CopyImageDeps {
  readonly clipboard: Clipboard;
  readonly events: ClipboardEvents;
}

export interface SavedImage {
  readonly name: string;
  readonly path: string;
  readonly deviceId: string | undefined;
}

export class CopyImage {
  constructor(private readonly deps: CopyImageDeps) {}

  async execute(image: SavedImage): Promise<void> {
    await this.deps.clipboard.writeImage(image.path);
    this.deps.events.imageCopied(image.name, image.deviceId);
  }
}
