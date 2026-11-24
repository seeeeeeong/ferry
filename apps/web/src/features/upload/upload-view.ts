import type { UploadResultDto } from '@ferry/contract';

import type { UploadProgress } from '../../api/upload-client';
import { el, section } from '../../lib/dom';
import { errorMessage } from '../../lib/errors';
import { SpeedMeter } from '../../lib/speed-meter';
import {
  createUploadProgress,
  type UploadProgressView,
} from './upload-progress';

export interface UploadDeps {
  readonly upload: (
    files: readonly File[],
    onProgress: (progress: UploadProgress) => void,
    signal: AbortSignal,
  ) => Promise<UploadResultDto>;
  readonly now: () => number;
  readonly receiveFolder: () => Promise<string>;
}

const uploadLabel = (files: readonly File[]): string =>
  files.length === 1 ? (files[0]?.name ?? '1 file') : `${files.length} files`;

const runUpload = async (
  files: readonly File[],
  deps: UploadDeps,
  view: UploadProgressView,
): Promise<void> => {
  const meter = new SpeedMeter();
  const controller = new AbortController();
  view.onCancel(() => {
    controller.abort();
  });
  const startedAt = deps.now();
  view.start(
    uploadLabel(files),
    files.reduce((sum, file) => sum + file.size, 0),
  );
  try {
    const result = await deps.upload(
      files,
      ({ loaded, total }) => {
        meter.record(deps.now(), loaded);
        view.update(loaded, total, meter.bytesPerSecond());
      },
      controller.signal,
    );
    view.finish(result.saved, deps.now() - startedAt);
  } catch (error) {
    view.fail(errorMessage(error));
  }
};

export const mountUpload = (deps: UploadDeps): HTMLElement => {
  const input = el('input', {
    type: 'file',
    multiple: true,
    id: 'upload-input',
    className: 'visually-hidden',
  });
  const destination = el('span', { textContent: 'Saved to your Mac' });
  const picker = el('label', { className: 'picker', htmlFor: 'upload-input' }, [
    el('strong', { textContent: 'Choose files' }),
    destination,
  ]);
  void deps
    .receiveFolder()
    .then((name) => {
      destination.textContent = `Saved to ${name} on your Mac`;
    })
    .catch(() => undefined);
  const progress = createUploadProgress();
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length > 0) {
      void runUpload(files, deps, progress);
    }
  });
  return section('Send to Mac', [input, picker, progress.element]);
};
