import type { HostCommand } from '@skiff/contract';

import type { Skiff } from './skiff.js';

type CommandOf<T extends HostCommand['command']> = Extract<
  HostCommand,
  { command: T }
>;
type Handlers = {
  [T in HostCommand['command']]: (
    skiff: Skiff,
    command: CommandOf<T>,
  ) => unknown;
};

const HANDLERS: Handlers = {
  offer: (skiff, { path, target }) =>
    skiff.offerFile.execute({
      path,
      ...(target === undefined ? {} : { target }),
    }),
  withdraw: (skiff, { id }) => {
    skiff.withdrawOffer.execute(id);
  },
  approve: (skiff, { id }) => {
    skiff.answerAccessRequest.approve(id);
  },
  decline: (skiff, { id }) => {
    skiff.answerAccessRequest.decline(id);
  },
  forget: (skiff, { id }) => {
    skiff.forgetDevice.execute(id);
  },
  rename: (skiff, { id, name }) => {
    skiff.renameDevice.execute({ id, name });
  },
  reveal: (skiff, { name }) => skiff.revealReceived(name),
};

export const runHostCommand = async (
  skiff: Skiff,
  command: HostCommand,
): Promise<void> => {
  const handle = HANDLERS[command.command] as (
    skiff: Skiff,
    command: HostCommand,
  ) => unknown;
  await handle(skiff, command);
};
