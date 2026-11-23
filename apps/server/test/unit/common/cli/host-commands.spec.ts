import { describe, expect, it } from 'vitest';

import { parseHostCommand } from '../../../../src/common/cli/host-commands.js';

describe('parseHostCommand', () => {
  it('reads an offer command', () => {
    expect(parseHostCommand('{"command":"offer","path":"/tmp/a.mov"}')).toEqual(
      {
        command: 'offer',
        path: '/tmp/a.mov',
      },
    );
  });

  it.each(['not json', '{"command":"delete"}', '{"command":"offer"}', ''])(
    'ignores %j',
    (line) => {
      expect(parseHostCommand(line)).toBeUndefined();
    },
  );
});
