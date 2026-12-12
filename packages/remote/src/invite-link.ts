export interface RemoteInvite {
  readonly hostId: string;
  readonly secret: string;
}

export const remoteInviteUrl = (
  pageUrl: string,
  invite: RemoteInvite,
): string => {
  const url = new URL(pageUrl);
  url.hash = new URLSearchParams({
    h: invite.hostId,
    s: invite.secret,
  }).toString();
  return url.toString();
};

export const parseRemoteInvite = (hash: string): RemoteInvite | undefined => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const hostId = params.get('h');
  const secret = params.get('s');
  return hostId && secret ? { hostId, secret } : undefined;
};
