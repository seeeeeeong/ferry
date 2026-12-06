import type { HostCommand } from '@ferry/contract';

import type { Ferry } from './start-ferry.js';

export const runHostCommand = async (
  ferry: Ferry,
  command: HostCommand,
): Promise<void> => {
  switch (command.command) {
    case 'offer': {
      await ferry.offerFile.execute({
        path: command.path,
        ...(command.target === undefined ? {} : { target: command.target }),
      });
      return;
    }
    case 'withdraw': {
      ferry.withdrawOffer.execute(command.id);
      return;
    }
    case 'approve': {
      ferry.answerAccessRequest.approve(command.id);
      return;
    }
    case 'decline': {
      ferry.answerAccessRequest.decline(command.id);
      return;
    }
    case 'forget': {
      ferry.forgetDevice.execute(command.id);
      return;
    }
    case 'rename': {
      ferry.renameDevice.execute({ id: command.id, name: command.name });
      return;
    }
  }
};
