import type { IceServer } from './signal.js';

export interface Description {
  readonly type: string;
  readonly sdp?: string;
}

export interface Candidate {
  readonly candidate: string;
  readonly sdpMid: string | null;
  readonly sdpMLineIndex: number | null;
}

export interface DataChannelLike {
  readonly readyState: string;
  binaryType: string;
  send(data: Uint8Array<ArrayBuffer>): void;
  close(): void;
  addEventListener(type: 'open' | 'close', listener: () => void): void;
  addEventListener(
    type: 'message',
    listener: (event: { readonly data: unknown }) => void,
  ): void;
}

export interface PeerLike {
  readonly localDescription: Description | null;
  readonly remoteDescription: Description | null;
  onicecandidate:
    ((event: { readonly candidate: Candidate | null }) => void) | null;
  createDataChannel(
    label: string,
    init: { negotiated: boolean; id: number; ordered: boolean },
  ): DataChannelLike;
  createOffer(): Promise<Description>;
  createAnswer(): Promise<Description>;
  setLocalDescription(description: Description): Promise<void>;
  setRemoteDescription(description: Description): Promise<void>;
  addIceCandidate(candidate: Candidate): Promise<void>;
  close(): void;
}

export type PeerFactory = (config: { iceServers: IceServer[] }) => PeerLike;
