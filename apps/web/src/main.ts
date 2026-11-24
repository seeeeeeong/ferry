import './styles.css';

import {
  fetchMacClipboard,
  fetchOutbox,
  fetchReceiveFolder,
  sendText,
} from './api/http-client';
import { subscribeServerEvents } from './api/server-events';
import { uploadFiles, uploadFile } from './api/upload-client';
import { createConnectionBadge } from './components/connection-badge';
import { mountInbox, type InboxView } from './features/inbox/inbox-view';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';
import { el } from './lib/dom';

const LOGO_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8m-4-3 4 4 4-4M3 14h10"/></svg>';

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
      el('h1', { className: 'brand' }, [
        el('span', { className: 'logo', innerHTML: LOGO_SVG }),
        'ferry',
      ]),
      badge.element,
    ]),
    mountUpload({
      upload: uploadFiles,
      now: () => performance.now(),
      receiveFolder: fetchReceiveFolder,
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
