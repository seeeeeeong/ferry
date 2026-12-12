import './styles.css';

import {
  HostOfflineError,
  joinHost,
  parseRemoteInvite,
  type JoinedHost,
  type PeerLike,
} from '@skiff/remote';

import { startHeartbeat } from './api/remote-heartbeat';
import {
  createRemoteHostStore,
  type RemoteHostRecord,
} from './api/remote-host-store';

const signalUrl = import.meta.env.VITE_SKIFF_SIGNAL_URL ?? '';
const status = document.querySelector('#remote-status');

const localStorageOrNothing = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

const store = createRemoteHostStore(localStorageOrNothing());

const show = (text: string): void => {
  if (status) {
    status.textContent = text;
  }
};

const createPeer = (config: { iceServers: unknown[] }): PeerLike =>
  new RTCPeerConnection(config as RTCConfiguration) as unknown as PeerLike;

const join = (
  hostId: string,
  secret: string,
  deviceSecret?: string,
): Promise<JoinedHost> =>
  joinHost({
    signalUrl,
    hostId,
    secret,
    userAgent: navigator.userAgent,
    createPeer,
    ...(deviceSecret === undefined ? {} : { deviceSecret }),
  });

const joinFromInvite = async (): Promise<JoinedHost | undefined> => {
  const invite = parseRemoteInvite(location.hash);
  if (!invite) {
    return undefined;
  }
  history.replaceState(null, '', location.pathname);
  const joined = await join(invite.hostId, invite.secret);
  if (joined.credentials) {
    store.save({ hostId: invite.hostId, ...joined.credentials });
  }
  return joined;
};

const joinRemembered = (record: RemoteHostRecord): Promise<JoinedHost> =>
  join(record.hostId, record.remoteKey, record.deviceSecret);

const start = async (): Promise<void> => {
  const remembered = store.load();
  const joined =
    (await joinFromInvite()) ??
    (remembered && (await joinRemembered(remembered)));
  if (!joined) {
    show('Scan the QR code on your Mac to connect.');
    return;
  }
  show('Connected to your Mac.');
  startHeartbeat({
    secure: joined.secure,
    onLost: () => {
      joined.secure.close();
      show('Disconnected from your Mac. Scan the QR code again.');
    },
  });
};

start().catch((error: unknown) => {
  show(
    error instanceof HostOfflineError
      ? error.message
      : 'Could not reach your Mac. Scan the QR code again.',
  );
});
