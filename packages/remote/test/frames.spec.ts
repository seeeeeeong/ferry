import { describe, expect, it } from 'vitest';

import {
  decodeFrame,
  encodeFrame,
  FRAME_TYPES,
  FrameError,
  jsonFrame,
  MAX_FRAME_BYTES,
  readFrameJson,
} from '../src/frames.js';

describe('frames', () => {
  it('round-trips type, stream and payload', () => {
    const payload = Uint8Array.from([1, 2, 3]);
    const bytes = encodeFrame({
      type: FRAME_TYPES.reqBody,
      stream: 7,
      payload,
    });

    expect(bytes.byteLength).toBe(8);
    expect(decodeFrame(bytes)).toEqual({
      type: FRAME_TYPES.reqBody,
      stream: 7,
      payload,
    });
  });

  it('decodes from an ArrayBuffer and from a view into a larger buffer', () => {
    const bytes = encodeFrame(jsonFrame(FRAME_TYPES.hello, { a: 1 }));
    const padded = new Uint8Array(bytes.byteLength + 4);
    padded.set(bytes, 4);

    expect(readFrameJson(decodeFrame(bytes.buffer))).toEqual({ a: 1 });
    expect(readFrameJson(decodeFrame(padded.subarray(4)))).toEqual({ a: 1 });
  });

  it('refuses short frames, unknown types and frames over 64 KiB', () => {
    expect(() => decodeFrame(new Uint8Array(4))).toThrow(FrameError);
    expect(() => decodeFrame(Uint8Array.from([99, 0, 0, 0, 0]))).toThrow(
      FrameError,
    );
    expect(() =>
      encodeFrame({
        type: FRAME_TYPES.resBody,
        stream: 1,
        payload: new Uint8Array(MAX_FRAME_BYTES),
      }),
    ).toThrow(FrameError);
  });
});
