export interface DropHandlers {
  readonly onHover: (deviceId: string | undefined) => void;
  readonly onActive: (active: boolean) => void;
  readonly onDrop: (
    files: readonly File[],
    deviceId: string | undefined,
  ) => void;
}

const carriesFiles = (event: DragEvent): boolean =>
  event.dataTransfer?.types.includes('Files') ?? false;

const deviceAt = (event: DragEvent): string | undefined => {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  return target?.closest<HTMLElement>('[data-device]')?.dataset.device;
};

export const attachDropZone = (
  root: HTMLElement,
  handlers: DropHandlers,
): void => {
  let depth = 0;
  root.addEventListener('dragenter', (event) => {
    if (!carriesFiles(event)) {
      return;
    }
    depth++;
    handlers.onActive(true);
  });
  root.addEventListener('dragover', (event) => {
    if (!carriesFiles(event)) {
      return;
    }
    event.preventDefault();
    handlers.onHover(deviceAt(event));
  });
  root.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) {
      handlers.onActive(false);
      handlers.onHover(undefined);
    }
  });
  root.addEventListener('drop', (event) => {
    event.preventDefault();
    depth = 0;
    handlers.onActive(false);
    handlers.onHover(undefined);
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length > 0) {
      handlers.onDrop(files, deviceAt(event));
    }
  });
};
