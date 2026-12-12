import './styles.css';
import './host.css';

import { HOST_TOKEN_FRAGMENT } from '@skiff/contract';

import { fetchHostState, signIn, subscribeHostEvents } from './api/host-client';
import { createHostShell } from './api/host-shell';
import { attachDropZone } from './features/devices/drop-zone';
import { HostController } from './host/controller';
import { createHostPage, type HostPage } from './host/page';
import { errorMessage } from './lib/errors';

declare global {
  interface Window {
    skiffHost?: {
      dropPaths(paths: readonly string[], x: number, y: number): void;
    };
  }
}

const tokenFromFragment = (): string | undefined => {
  const value = new URLSearchParams(location.hash.slice(1)).get(
    HOST_TOKEN_FRAGMENT,
  );
  history.replaceState(null, '', location.pathname);
  return value ?? undefined;
};

const wire = (
  page: HostPage,
  controller: HostController,
  shell: ReturnType<typeof createHostShell>,
) => {
  attachDropZone(page.root, {
    onHover: (id) => {
      controller.hover(id);
    },
    onActive: (active) => {
      controller.dragging(active);
    },
    onDrop: (files, id) => {
      controller.dropped({ kind: 'files', files }, id);
    },
  });
  page.connectButton.addEventListener('click', () => {
    controller.toggleConnect();
  });
  page.chooseButton.addEventListener('click', () => {
    controller.chooseFiles();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      controller.cancel();
    }
  });
  new ResizeObserver(() => {
    shell.resize(page.root.offsetHeight);
  }).observe(page.root);
};

const exposeToApp = (controller: HostController): void => {
  window.skiffHost = {
    dropPaths: (paths, x, y) => {
      const target = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>('[data-device]')?.dataset.device;
      controller.dropped({ kind: 'paths', paths }, target);
    },
  };
};

const start = async (): Promise<void> => {
  const page = createHostPage();
  document.body.append(page.root);
  let pickTarget: string | undefined;
  const shell = createHostShell((target) => {
    pickTarget = target;
    page.picker.click();
  });
  document.body.dataset.shell = shell.kind;
  const token = tokenFromFragment();
  if (token !== undefined) {
    await signIn(token);
  }
  const controller = new HostController(page, shell, await fetchHostState());
  controller.render();
  page.picker.addEventListener('change', () => {
    controller.dropped(
      { kind: 'files', files: [...(page.picker.files ?? [])] },
      pickTarget,
    );
    page.picker.value = '';
  });
  wire(page, controller, shell);
  exposeToApp(controller);
  controller.render();
  subscribeHostEvents({
    onEvent: (event) => {
      controller.apply(event);
    },
    onState: (state) => {
      controller.connection(state);
      if (state === 'online') {
        void fetchHostState().then((fresh) => {
          controller.replace(fresh);
        });
      }
    },
  });
};

start().catch((error: unknown) => {
  document.body.textContent = errorMessage(error);
});
