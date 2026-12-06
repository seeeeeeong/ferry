import type { HostCommand } from '@ferry/contract';

import type { Ferry } from './ferry.js';

type CommandOf<T extends HostCommand['command']> = Extract<
  HostCommand,
  { command: T }
>;
type Handlers = {
  [T in HostCommand['command']]: (
    ferry: Ferry,
    command: CommandOf<T>,
  ) => unknown;
};

const HANDLERS: Handlers = {
  offer: (ferry, { path, target }) =>
    ferry.offerFile.execute({
      path,
      ...(target === undefined ? {} : { target }),
    }),
  withdraw: (ferry, { id }) => {
    ferry.withdrawOffer.execute(id);
  },
  approve: (ferry, { id }) => {
    ferry.answerAccessRequest.approve(id);
  },
  decline: (ferry, { id }) => {
    ferry.answerAccessRequest.decline(id);
  },
  forget: (ferry, { id }) => {
    ferry.forgetDevice.execute(id);
  },
  rename: (ferry, { id, name }) => {
    ferry.renameDevice.execute({ id, name });
  },
  reveal: (ferry, { name }) => ferry.revealReceived(name),
};

export const runHostCommand = async (
  ferry: Ferry,
  command: HostCommand,
): Promise<void> => {
  const handle = HANDLERS[command.command] as (
    ferry: Ferry,
    command: HostCommand,
  ) => unknown;
  await handle(ferry, command);
};
