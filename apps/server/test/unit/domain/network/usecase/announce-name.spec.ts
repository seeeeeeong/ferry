import { describe, expect, it } from 'vitest';

import { AnnounceName } from '../../../../../src/domain/network/usecase/announce-name.js';
import { RecordingAnnouncer } from '../../../../support/fakes.js';

describe('AnnounceName', () => {
  it('drops the port from the name on port 80', () => {
    const announceName = new AnnounceName({
      announcer: new RecordingAnnouncer(),
      port: 80,
    });

    expect(announceName.localAuthority()).toBeUndefined();
    announceName.execute('192.168.0.7');
    expect(announceName.localAuthority()).toBe('skiff.local');
  });

  it('has no name without an announcer', () => {
    const announceName = new AnnounceName({ announcer: undefined, port: 80 });

    announceName.execute('192.168.0.7');

    expect(announceName.localAuthority()).toBeUndefined();
  });
});
