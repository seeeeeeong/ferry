import { sendHostCommand, stageFile } from './host-client';

export type ShellKind = 'mac' | 'browser';

export type ShellMessage =
  | { readonly type: 'resize'; readonly height: number }
  | { readonly type: 'pick-files'; readonly target?: string }
  | { readonly type: 'reveal'; readonly name: string }
  | { readonly type: 'change-folder' }
  | { readonly type: 'open-settings' };

export interface HostShell {
  readonly kind: ShellKind;
  pickFiles(target: string | undefined): void;
  offerFiles(files: readonly File[], target: string | undefined): Promise<void>;
  reveal(name: string): Promise<void>;
  changeFolder(): void;
  openSettings(): void;
  resize(height: number): void;
}

interface MessageHandler {
  postMessage(message: ShellMessage): void;
}

declare global {
  interface Window {
    readonly webkit?: {
      readonly messageHandlers?: { readonly ferry?: MessageHandler };
    };
  }
}

const offerAll = async (
  files: readonly File[],
  target: string | undefined,
): Promise<void> => {
  for (const file of files) {
    await stageFile(file, target);
  }
};

const nativeHandler = (): MessageHandler | undefined =>
  window.webkit?.messageHandlers?.ferry;

const macShell = (native: MessageHandler): HostShell => ({
  kind: 'mac',
  pickFiles: (target) => {
    native.postMessage(
      target === undefined
        ? { type: 'pick-files' }
        : { type: 'pick-files', target },
    );
  },
  offerFiles: offerAll,
  reveal: (name) => {
    native.postMessage({ type: 'reveal', name });
    return Promise.resolve();
  },
  changeFolder: () => {
    native.postMessage({ type: 'change-folder' });
  },
  openSettings: () => {
    native.postMessage({ type: 'open-settings' });
  },
  resize: (height) => {
    native.postMessage({ type: 'resize', height });
  },
});

const browserShell = (
  choose: (target: string | undefined) => void,
): HostShell => ({
  kind: 'browser',
  pickFiles: choose,
  offerFiles: offerAll,
  reveal: (name) => sendHostCommand({ command: 'reveal', name }),
  changeFolder: () => undefined,
  openSettings: () => undefined,
  resize: () => undefined,
});

export const createHostShell = (
  choose: (target: string | undefined) => void,
): HostShell => {
  const native = nativeHandler();
  return native ? macShell(native) : browserShell(choose);
};
