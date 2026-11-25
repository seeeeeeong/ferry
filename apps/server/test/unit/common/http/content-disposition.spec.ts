import { describe, expect, it } from 'vitest';

import {
  attachmentDisposition,
  inlineDisposition,
} from '../../../../src/common/http/content-disposition.js';

describe('attachmentDisposition', () => {
  it('keeps ASCII names readable', () => {
    expect(attachmentDisposition('trip.mov')).toBe(
      `attachment; filename="trip.mov"; filename*=UTF-8''trip.mov`,
    );
  });

  it('encodes Korean names and replaces them in the ASCII fallback', () => {
    expect(attachmentDisposition('사진 "1".jpg')).toBe(
      `attachment; filename="__ _1_.jpg"; filename*=UTF-8''%EC%82%AC%EC%A7%84%20%221%22.jpg`,
    );
  });
});

describe('inlineDisposition', () => {
  it('names the file the same way for a page the browser shows', () => {
    expect(inlineDisposition('보고서.pdf')).toBe(
      `inline; filename="___.pdf"; filename*=UTF-8''%EB%B3%B4%EA%B3%A0%EC%84%9C.pdf`,
    );
  });
});
