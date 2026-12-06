import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  FALLBACK_FILE_NAME,
  sanitizeFileName,
} from '../../transfer/model/file-name-policy.js';

export interface StagedFile {
  readonly name: string;
  readonly content: AsyncIterable<Uint8Array>;
}

export class StagingFolder {
  private count = 0;

  constructor(private readonly directory: string) {}

  async clear(): Promise<void> {
    await rm(this.directory, { recursive: true, force: true });
  }

  async write(file: StagedFile): Promise<string> {
    this.count++;
    const folder = join(this.directory, String(this.count));
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const path = join(
      folder,
      sanitizeFileName(file.name) ?? FALLBACK_FILE_NAME,
    );
    await pipeline(Readable.from(file.content), createWriteStream(path));
    return path;
  }
}
