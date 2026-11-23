import { describe, expect, it } from 'vitest';

import { downloadPath, joinPath } from '../src/routes.js';

describe('routes', () => {
  it('encodes the outbox id into the download path', () => {
    expect(downloadPath('a b/c')).toBe('/api/outbox/a%20b%2Fc/download');
  });

  it('puts the invite token into the join path', () => {
    expect(joinPath('x+y')).toBe('/join?t=x%2By');
  });
});
