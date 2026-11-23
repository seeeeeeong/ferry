import './styles.css';

import {
  fetchMacClipboard,
  fetchOutbox,
  sendText,
  uploadFiles,
} from './api/http-client';
import { subscribeServerEvents } from './api/server-events';
import { mountInbox, type InboxView } from './features/inbox/inbox-view';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';
import { createConnectionBadge } from './lib/connection-badge';
import { el } from './lib/dom';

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
      el('h1', { className: 'brand', textContent: 'localdrop' }),
      badge.element,
    ]),
    mountUpload({ upload: uploadFiles, now: () => performance.now() }),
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
