import { dirname, basename } from 'node:path';

import { ROUTES, type OutboxDto, type ReceiveFolderDto } from '@ferry/contract';
import type { FastifyInstance } from 'fastify';

import { closeWhenStalled } from '../../../common/http/close-when-stalled.js';
import { attachmentDisposition } from '../../../common/http/content-disposition.js';
import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import type { FinishDownload } from '../usecase/finish-download.js';
import type { ListOutbox } from '../usecase/list-outbox.js';
import type { OpenDownload } from '../usecase/open-download.js';
import { toOutboxItemDto } from './transfer-dto.js';

export interface TransferRoutesDeps {
  readonly listOutbox: ListOutbox;
  readonly openDownload: OpenDownload;
  readonly finishDownload: FinishDownload;
  readonly receiveDirectory: string;
  readonly idleTimeoutMs: number;
}

const registerDownloadRoute = (
  app: FastifyInstance,
  deps: TransferRoutesDeps,
): void => {
  app.get<{ Params: { id: string } }>(
    ROUTES.download,
    async (request, reply) => {
      try {
        const item = deps.openDownload.execute(request.params.id);
        const startedAt = Date.now();
        closeWhenStalled(reply.raw, deps.idleTimeoutMs);
        reply.raw.once('finish', () => {
          deps.finishDownload.execute(item, Date.now() - startedAt);
        });
        return await reply
          .header('content-disposition', attachmentDisposition(item.name))
          .sendFile(basename(item.source), dirname(item.source), {
            dotfiles: 'allow',
          });
      } catch (error) {
        if (error instanceof OutboxItemNotFoundError) {
          return reply.code(404).send({ message: error.message });
        }
        throw error;
      }
    },
  );
};

export const registerTransferRoutes = (
  app: FastifyInstance,
  deps: TransferRoutesDeps,
): void => {
  app.get(ROUTES.receiveFolder, (): Promise<ReceiveFolderDto> =>
    Promise.resolve({ name: basename(deps.receiveDirectory) }),
  );

  app.get(ROUTES.outbox, (): Promise<OutboxDto> =>
    Promise.resolve({
      items: deps.listOutbox.execute().map(toOutboxItemDto),
    }),
  );

  registerDownloadRoute(app, deps);
};
