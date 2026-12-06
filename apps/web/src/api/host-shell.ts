import { sendHostCommand, stageFile } from './host-client';

export type ShellKind = 'mac' | 'browser';

export type Payload =
  | { readonly kind: 'files'; readonly files: readonly File[] }
  | { readonly kind: 'paths'; readonly paths: readonly string[] };

export type ShellMessage =
  | { readonly type: 'resize'; readonly height: number }
  | { readonly type: 'pick-files'; readonly target?: string }
  | {
      readonly type: 'offer-paths';
      readonly paths: readonly string[];
      readonly target?: string;
    }
  | { readonly type: 'reveal'; readonly name: string }
  | { readonly type: 'change-folder' };

export interface HostShell {
  readonly kind: ShellKind;
  pickFiles(target: string | undefined): void;
  offer(payload: Payload, target: string | undefined): Promise<void>;
  reveal(name: string): Promise<void>;
  changeFolder(): void;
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

const stageAll = async (
  payload: Payload,
  target: string | undefined,
): Promise<void> => {
  if (payload.kind === 'paths') {
    throw new Error('Only the ferry app can offer files by path.');
  }
  for (const file of payload.files) {
    await stageFile(file, target);
  }
};

const withTarget = (target: string | undefined): { target?: string } =>
  target === undefined ? {} : { target };

const nativeHandler = (): MessageHandler | undefined =>
  window.webkit?.messageHandlers?.ferry;

const macShell = (native: MessageHandler): HostShell => ({
  kind: 'mac',
  pickFiles: (target) => {
    native.postMessage({ type: 'pick-files', ...withTarget(target) });
  },
  offer: (payload, target) => {
    if (payload.kind === 'files') {
      return stageAll(payload, target);
    }
    native.postMessage({
      type: 'offer-paths',
      paths: payload.paths,
      ...withTarget(target),
    });
    return Promise.resolve();
  },
  reveal: (name) => {
    native.postMessage({ type: 'reveal', name });
    return Promise.resolve();
  },
  changeFolder: () => {
    native.postMessage({ type: 'change-folder' });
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
  offer: stageAll,
  reveal: (name) => sendHostCommand({ command: 'reveal', name }),
  changeFolder: () => undefined,
  resize: () => undefined,
});

export const createHostShell = (
  choose: (target: string | undefined) => void,
): HostShell => {
  const native = nativeHandler();
  return native ? macShell(native) : browserShell(choose);
};
