import './styles.css';

import {
  fetchMacClipboard,
  fetchOutbox,
  fetchReceiveFolder,
  fetchUnfinishedUploads,
  sendText,
} from './api/http-client';
import { subscribeServerEvents } from './api/server-events';
import { uploadFiles, uploadFile } from './api/upload-client';
import { createConnectionBadge } from './components/connection-badge';
import { LOGO_ICON } from './components/icons';
import { mountInbox, type InboxView } from './features/inbox/inbox-view';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';
import { el } from './lib/dom';

const refreshInbox = async (inbox: InboxView): Promise<void> => {
  const outbox = await fetchOutbox().catch(() => undefined);
  if (outbox) {
    inbox.render(outbox.items);
  }
};

const pastedName = (image: File): string =>
  `Pasted image.${image.type.split('/')[1] ?? 'png'}`;

const sendPastedImage = async (image: File): Promise<void> => {
  await uploadFile({
    file: new File([image], pastedName(image), { type: image.type }),
    signal: new AbortController().signal,
    onSent: () => undefined,
    purpose: 'clipboard',
  });
};

const start = (root: HTMLElement): void => {
  const badge = createConnectionBadge();
  const inbox = mountInbox();
  root.append(
    el('header', { className: 'top' }, [
      el('span', { className: 'app-icon', innerHTML: LOGO_ICON }),
      el('div', { className: 'lockup' }, [
        el('h1', { className: 'brand', textContent: 'ferry' }),
        badge.element,
      ]),
    ]),
    mountUpload({
      upload: uploadFiles,
      now: () => performance.now(),
      receiveFolder: fetchReceiveFolder,
      unfinished: fetchUnfinishedUploads,
    }),
    inbox.element,
    mountText({
      send: sendText,
      readMac: fetchMacClipboard,
      sendImage: sendPastedImage,
    }),
  );
  subscribeServerEvents({
    onEvent: (event) => {
      if (event.type === 'outbox-changed') {
        inbox.render(event.items);
      }
    },
    onState: (state) => {
      badge.set(state);
      if (state === 'online') {
        void refreshInbox(inbox);
      }
    },
  });
};

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  start(root);
}
