import type { HostEvent } from '@skiff/contract';
import type { FastifyInstance } from 'fastify';

import type { EventStream } from '../common/events/event-stream.js';
import type { PresentInvite } from '../domain/invite/usecase/present-invite.js';
import type { AnswerAccessRequest } from '../domain/session/usecase/answer-access-request.js';
import type { ExpireAccessRequests } from '../domain/session/usecase/expire-access-requests.js';
import type { ForgetDevice } from '../domain/session/usecase/forget-device.js';
import type { RenameDevice } from '../domain/session/usecase/rename-device.js';
import type { OfferFile } from '../domain/transfer/usecase/offer-file.js';
import type { WithdrawOffer } from '../domain/transfer/usecase/withdraw-offer.js';

export interface Skiff {
  readonly app: FastifyInstance;
  readonly port: number;
  readonly hostUrl: string;
  readonly host: EventStream<HostEvent>;
  readonly presentInvite: PresentInvite;
  readonly offerFile: OfferFile;
  readonly withdrawOffer: WithdrawOffer;
  readonly forgetDevice: ForgetDevice;
  readonly renameDevice: RenameDevice;
  readonly answerAccessRequest: AnswerAccessRequest;
  readonly expireAccessRequests: ExpireAccessRequests;
  revealReceived(name: string): Promise<void>;
  close(): Promise<void>;
}
