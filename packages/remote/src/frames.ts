export const FRAME_TYPES = {
  confirm: 1,
  hello: 2,
  welcome: 3,
  reqHead: 10,
  reqBody: 11,
  reqEnd: 12,
  resHead: 13,
  resBody: 14,
  resEnd: 15,
  window: 16,
  reset: 17,
  ping: 20,
  pong: 21,
} as const;

export type FrameType = (typeof FRAME_TYPES)[keyof typeof FRAME_TYPES];

export interface Frame {
  readonly type: FrameType;
  readonly stream: number;
  readonly payload: Uint8Array;
}

export const FRAME_HEADER_BYTES = 5;
export const MAX_FRAME_BYTES = 64 * 1024;

export class FrameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrameError';
  }
}

const KNOWN_TYPES = new Set<number>(Object.values(FRAME_TYPES));
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const isFrameType = (value: number): value is FrameType =>
  KNOWN_TYPES.has(value);

export const encodeFrame = (frame: Frame): Uint8Array<ArrayBuffer> => {
  const size = FRAME_HEADER_BYTES + frame.payload.byteLength;
  if (size > MAX_FRAME_BYTES) {
    throw new FrameError('The frame is larger than 64 KiB.');
  }
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, frame.type);
  view.setUint32(1, frame.stream);
  bytes.set(frame.payload, FRAME_HEADER_BYTES);
  return bytes;
};

export const decodeFrame = (data: ArrayBuffer | Uint8Array): Frame => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength < FRAME_HEADER_BYTES) {
    throw new FrameError('The frame is shorter than its header.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = view.getUint8(0);
  if (!isFrameType(type)) {
    throw new FrameError(`Unknown frame type ${String(type)}.`);
  }
  return {
    type,
    stream: view.getUint32(1),
    payload: bytes.subarray(FRAME_HEADER_BYTES),
  };
};

export const jsonFrame = (type: FrameType, value: unknown): Frame => ({
  type,
  stream: 0,
  payload: encoder.encode(JSON.stringify(value)),
});

export const readFrameJson = (frame: Frame): unknown =>
  JSON.parse(decoder.decode(frame.payload));
