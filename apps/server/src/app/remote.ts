import { join } from 'node:path';

import { deriveHostIdentity, remoteInviteUrl } from '@skiff/remote';

import type { RemoteArgs } from '../common/cli/parse-args.js';
import { loadPeerFactory } from '../domain/remote/adapter/datachannel-peer.js';
import { FileRemoteKeyStore } from '../domain/remote/adapter/file-remote-key-store.js';
import { RemoteHost } from '../domain/remote/adapter/remote-host.js';
import { GreetPhone } from '../domain/remote/usecase/greet-phone.js';
import { PruneRemoteKeys } from '../domain/remote/usecase/prune-remote-keys.js';
import { AuthorizeRequest } from '../domain/session/usecase/authorize-request.js';
import { RedeemInvite } from '../domain/session/usecase/redeem-invite.js';
import { reportFailure, type Core } from './core.js';

export interface RemoteRunning {
  readonly remoteLink: (token: string) => string;
  stop(): Promise<void>;
}

const REMOTE_FILE = 'remote.json';
const WEBRTC_MISSING = 'Remote mode is off: WebRTC is not available.';

const greetPhone = (core: Core, keys: FileRemoteKeyStore): GreetPhone =>
  new GreetPhone({
    redeemInvite: new RedeemInvite({
      store: core.sessions,
      devices: core.devices,
      roster: core.roster,
      secrets: core.secrets,
      clock: core.clock,
    }),
    authorizeRequest: new AuthorizeRequest({
      devices: core.devices,
      secrets: core.secrets,
    }),
    secrets: core.secrets,
    keys,
  });

const openKeys = async (
  core: Core,
  onError: (error: unknown) => void,
): Promise<FileRemoteKeyStore | undefined> => {
  try {
    return await FileRemoteKeyStore.open({
      path: join(core.config.stateDirectory, REMOTE_FILE),
      generate: () => core.secrets.generate(),
      onError,
    });
  } catch {
    return undefined;
  }
};

const launchRemote = async (
  core: Core,
  remote: RemoteArgs,
): Promise<RemoteRunning | undefined> => {
  const createPeer = await loadPeerFactory();
  if (!createPeer) {
    reportFailure(core.host, new Error(WEBRTC_MISSING));
    return undefined;
  }
  const onError = (error: unknown): void => {
    reportFailure(core.host, error);
  };
  const keys = await openKeys(core, onError);
  if (!keys) {
    return undefined;
  }
  new PruneRemoteKeys({ keys, devices: core.devices }).execute();
  const { hostId, hostAuth } = await deriveHostIdentity(keys.hostSecret());
  const host = new RemoteHost({
    signalUrl: remote.signalUrl,
    hostId,
    hostAuth,
    createPeer,
    keys,
    currentInviteToken: () => core.sessions.currentInvite()?.token,
    greetPhone: greetPhone(core, keys),
    onError,
  });
  void host.startWithRetry();
  return {
    remoteLink: (token) =>
      remoteInviteUrl(remote.pageUrl, { hostId, secret: token }),
    stop: () => {
      host.stop();
      return keys.flush();
    },
  };
};

export const startRemote = async (
  core: Core,
  remote: RemoteArgs,
): Promise<RemoteRunning | undefined> => {
  try {
    return await launchRemote(core, remote);
  } catch (error) {
    reportFailure(core.host, error);
    return undefined;
  }
};
