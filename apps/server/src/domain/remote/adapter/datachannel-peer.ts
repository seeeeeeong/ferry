import type { PeerFactory, PeerLike } from '@skiff/remote';

export const loadPeerFactory = async (): Promise<PeerFactory | undefined> => {
  try {
    const { RTCPeerConnection } = await import('node-datachannel/polyfill');
    return (config) => new RTCPeerConnection(config) as unknown as PeerLike;
  } catch {
    return undefined;
  }
};
