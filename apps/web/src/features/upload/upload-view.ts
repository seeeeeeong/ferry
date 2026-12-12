import type { UnfinishedUploadDto, UploadResultDto } from '@skiff/contract';

import type { UploadProgress } from '../../api/upload-client';
import { createMacHero } from '../../components/mac-hero';
import { el } from '../../lib/dom';
import { errorMessage } from '../../lib/errors';
import { SpeedMeter } from '../../lib/speed-meter';
import {
  createUnfinishedList,
  type UnfinishedListView,
} from './unfinished-list';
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
  readonly unfinished: () => Promise<readonly UnfinishedUploadDto[]>;
  readonly onSent: () => void;
}

const refreshUnfinished = (
  deps: UploadDeps,
  view: UnfinishedListView,
): Promise<void> =>
  deps
    .unfinished()
    .then((items) => {
      view.render(items);
    })
    .catch(() => undefined);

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
  view.start(files);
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
    deps.onSent();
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
  const hero = createMacHero('upload-input');
  const progress = createUploadProgress(hero);
  const unfinished = createUnfinishedList();
  void refreshUnfinished(deps, unfinished);
  void deps
    .receiveFolder()
    .then((name) => {
      progress.rest(`Saves to ${name} on the Mac.`);
    })
    .catch(() => undefined);
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length > 0) {
      void runUpload(files, deps, progress).then(() =>
        refreshUnfinished(deps, unfinished),
      );
    }
  });
  return el('div', { className: 'upload' }, [
    input,
    hero.element,
    progress.element,
    unfinished.element,
  ]);
};
