import './styles.css';

import {
  fetchAccess,
  fetchHello,
  findHandoff,
  isOnIpAddress,
  requestAccess,
} from './api/access-client';
import {
  fetchMacClipboard,
  fetchOutbox,
  fetchReceiveFolder,
  fetchUnfinishedUploads,
  sendText,
} from './api/http-client';
import { subscribeServerEvents } from './api/server-events';
import { uploadFiles, uploadFile } from './api/upload-client';
import { createAppHeader, type AppHeader } from './components/app-header';
import { mountAccess } from './features/access/access-view';
import { mountHomeHint } from './features/home-hint/home-hint-view';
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

const greet = (header: AppHeader): void => {
  void fetchHello()
    .then((hello) => {
      header.setMac(hello.macName);
    })
    .catch(() => undefined);
};

const offerHomeTip = (after: HTMLElement): (() => void) => {
  let offered = isOnIpAddress(location.hostname);
  return () => {
    if (offered) {
      return;
    }
    offered = true;
    const tip = mountHomeHint(navigator.userAgent);
    if (tip) {
      after.after(tip);
    }
  };
};

const uploadDeps = (sentAnchor: HTMLElement) => ({
  upload: uploadFiles,
  now: () => performance.now(),
  receiveFolder: fetchReceiveFolder,
  unfinished: fetchUnfinishedUploads,
  onSent: offerHomeTip(sentAnchor),
});

const start = (root: HTMLElement): void => {
  const header = createAppHeader();
  const inbox = mountInbox();
  const sentAnchor = document.createElement('div');
  const upload = mountUpload(uploadDeps(sentAnchor));
  root.append(
    header.element,
    upload,
    sentAnchor,
    inbox.element,
    mountText({
      send: sendText,
      readMac: fetchMacClipboard,
      sendImage: sendPastedImage,
    }),
  );
  greet(header);
  subscribeServerEvents({
    onEvent: (event) => {
      if (event.type === 'outbox-changed') {
        void refreshInbox(inbox);
      }
    },
    onState: (state) => {
      if (state === 'expired') {
        location.reload();
        return;
      }
      header.set(state);
      if (state === 'online') {
        void refreshInbox(inbox);
      }
    },
  });
};

const moveToLocalName = async (): Promise<boolean> => {
  if (!isOnIpAddress(location.hostname)) {
    return false;
  }
  const url = await findHandoff(await fetchHello()).catch(() => undefined);
  if (url === undefined) {
    return false;
  }
  location.replace(url);
  return true;
};

const boot = async (root: HTMLElement): Promise<void> => {
  const access = await fetchAccess().catch(() => undefined);
  if (access?.state !== 'approved') {
    const header = createAppHeader();
    root.append(
      header.element,
      mountAccess({
        request: requestAccess,
        check: fetchAccess,
        onApproved: () => {
          location.reload();
        },
        onState: (state) => {
          header.setNote(
            state === 'pending' ? 'Waiting for approval' : 'Not connected yet',
            state === 'pending',
          );
        },
      }),
    );
    return;
  }
  if (!(await moveToLocalName())) {
    start(root);
  }
};

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  void boot(root);
}
