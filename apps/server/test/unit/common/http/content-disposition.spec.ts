import { describe, expect, it } from 'vitest';

import { attachmentDisposition } from '../../../../src/common/http/content-disposition.js';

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
