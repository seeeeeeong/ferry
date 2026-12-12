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
import {
  createReceiveSheet,
  type ReceiveSheet,
} from './features/inbox/receive-sheet';
import { mountText } from './features/text/text-view';
import { mountUpload } from './features/upload/upload-view';
import { offersToAsk, stillOffered } from './lib/offers';
import { rememberedSet, saveSet } from './lib/remembered';

const HANDLED_KEY = 'skiff.handledOffers';

const refreshInbox = async (
  inbox: InboxView,
  sheet: ReceiveSheet,
): Promise<void> => {
  const outbox = await fetchOutbox().catch(() => undefined);
  if (!outbox) {
    return;
  }
  inbox.render(outbox.items);
  const handled = stillOffered(rememberedSet(HANDLED_KEY), outbox.items);
  saveSet(HANDLED_KEY, handled);
  sheet.show(offersToAsk(outbox.items, handled, Date.now()).toReversed());
};

const rememberHandled = (ids: readonly string[]): void => {
  saveSet(HANDLED_KEY, new Set([...rememberedSet(HANDLED_KEY), ...ids]));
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

const arrivedByHandoff = (): boolean => {
  const params = new URLSearchParams(location.search);
  if (!params.has('welcome')) {
    return false;
  }
  history.replaceState(null, '', location.pathname);
  return true;
};

const offerHomeTip = (after: HTMLElement): (() => void) => {
  let offered = isOnIpAddress(location.hostname);
  const offer = (): void => {
    if (offered) {
      return;
    }
    offered = true;
    const tip = mountHomeHint(navigator.userAgent);
    if (tip) {
      after.after(tip);
    }
  };
  return offer;
};

const uploadDeps = (onSent: () => void) => ({
  upload: uploadFiles,
  now: () => performance.now(),
  receiveFolder: fetchReceiveFolder,
  unfinished: fetchUnfinishedUploads,
  onSent,
});

const TEXT_DEPS = {
  send: sendText,
  readMac: fetchMacClipboard,
  sendImage: sendPastedImage,
};

const start = (root: HTMLElement): void => {
  const header = createAppHeader();
  const inbox = mountInbox();
  const sheet = createReceiveSheet(rememberHandled);
  const sentAnchor = document.createElement('div');
  const offerTip = offerHomeTip(sentAnchor);
  const upload = mountUpload(uploadDeps(offerTip));
  root.append(
    header.element,
    upload,
    sentAnchor,
    inbox.element,
    mountText(TEXT_DEPS),
    sheet.element,
  );
  if (arrivedByHandoff()) {
    offerTip();
  }
  greet(header);
  subscribeServerEvents({
    onEvent: (event) => {
      if (event.type === 'outbox-changed') {
        void refreshInbox(inbox, sheet);
      }
    },
    onState: (state) => {
      if (state === 'expired') {
        location.reload();
        return;
      }
      header.set(state);
      if (state === 'online') {
        void refreshInbox(inbox, sheet);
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
