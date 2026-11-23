import { stat } from 'node:fs/promises';

import type { FileInfo, FileInspector } from '../port/file-inspector.js';

export class FsFileInspector implements FileInspector {
  async inspect(path: string): Promise<FileInfo | undefined> {
    const stats = await stat(path).catch(() => undefined);
    return stats ? { isFile: stats.isFile(), size: stats.size } : undefined;
  }
}
