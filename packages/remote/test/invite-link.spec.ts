import { describe, expect, it } from 'vitest';

import { parseRemoteInvite, remoteInviteUrl } from '../src/invite-link.js';

describe('remote invite link', () => {
  it('puts the host id and secret in the fragment', () => {
    const url = remoteInviteUrl('https://skiff.pages.dev/', {
      hostId: 'h1',
      secret: 's1',
    });

    expect(url).toBe('https://skiff.pages.dev/#h=h1&s=s1');
    expect(parseRemoteInvite(new URL(url).hash)).toEqual({
      hostId: 'h1',
      secret: 's1',
    });
  });

  it('reads nothing from a fragment without both parts', () => {
    expect(parseRemoteInvite('#h=h1')).toBeUndefined();
    expect(parseRemoteInvite('')).toBeUndefined();
  });
});
