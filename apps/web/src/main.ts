import './styles.css';

import {
  fetchMacClipboard,
  fetchOutbox,
  fetchReceiveFolder,
  sendText,
} from './api/http-client';
import { subscribeServerEvents } from './api/server-events';
import { uploadFiles } from './api/upload-client';
import { mountInbox, type InboxView } from './features/inbox/inbox-view';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';
import { createConnectionBadge } from './lib/connection-badge';
import { el } from './lib/dom';

const LOGO_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8m-4-3 4 4 4-4M3 14h10"/></svg>';

const refreshInbox = async (inbox: InboxView): Promise<void> => {
  const outbox = await fetchOutbox().catch(() => undefined);
  if (outbox) {
    inbox.render(outbox.items);
  }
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
    mountText({ send: sendText, readMac: fetchMacClipboard }),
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
