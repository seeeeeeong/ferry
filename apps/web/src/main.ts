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
import { createAppHeader } from './components/app-header';
import { mountInbox, type InboxView } from './features/inbox/inbox-view';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';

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
  const header = createAppHeader();
  const inbox = mountInbox();
  root.append(
    header.element,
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
      header.set(state);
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
