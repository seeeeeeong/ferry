import type {
  ReceivedFileDto,
  UploadPurpose,
  UploadResultDto,
} from '@ferry/contract';

import { UploadQueue } from './upload-queue';
import { ConnectionLostError } from './upload-transport';

export { ConnectionLostError, UploadCancelledError } from './upload-transport';

export interface UploadProgress {
  readonly loaded: number;
  readonly total: number;
}

export interface FileUpload {
  readonly file: File;
  readonly signal: AbortSignal;
  readonly onSent: (bytes: number) => void;
  readonly purpose?: UploadPurpose;
}

export const uploadFile = async ({
  file,
  signal,
  onSent,
  purpose = 'file',
}: FileUpload): Promise<ReceivedFileDto> => {
  const [saved] = await new UploadQueue({
    jobs: [{ file, purpose }],
    signal,
    onSent,
  }).run();
  if (!saved) {
    throw new ConnectionLostError();
  }
  return saved;
};

export const uploadFiles = async (
  files: readonly File[],
  onProgress: (progress: UploadProgress) => void,
  signal: AbortSignal,
): Promise<UploadResultDto> => {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const saved = await new UploadQueue({
    jobs: files.map((file) => ({ file, purpose: 'file' })),
    signal,
    onSent: (loaded) => {
      onProgress({ loaded, total });
    },
  }).run();
  return { saved };
};
