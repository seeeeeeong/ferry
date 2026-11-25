import { dirname, basename } from 'node:path';

import {
  ROUTES,
  viewableType,
  type OutboxDto,
  type ReceiveFolderDto,
} from '@ferry/contract';
import type { FastifyInstance, FastifyReply } from 'fastify';

import { closeWhenStalled } from '../../../common/http/close-when-stalled.js';
import {
  attachmentDisposition,
  inlineDisposition,
} from '../../../common/http/content-disposition.js';
import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import type { OutboxItem } from '../model/transfer-file.js';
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

const NOT_VIEWABLE = 'This file can only be downloaded.';

const sendSource = (
  reply: FastifyReply,
  item: OutboxItem,
  contentType: boolean,
): FastifyReply =>
  reply.sendFile(basename(item.source), dirname(item.source), {
    dotfiles: 'allow',
    contentType,
  });

interface ItemRequest {
  readonly id: string;
  readonly reply: FastifyReply;
  readonly send: (item: OutboxItem) => FastifyReply | Promise<FastifyReply>;
}

const openItem = async (
  deps: TransferRoutesDeps,
  { id, reply, send }: ItemRequest,
): Promise<FastifyReply> => {
  try {
    const item = deps.openDownload.execute(id);
    closeWhenStalled(reply.raw, deps.idleTimeoutMs);
    return await send(item);
  } catch (error) {
    if (error instanceof OutboxItemNotFoundError) {
      return reply.code(404).send({ message: error.message });
    }
    throw error;
  }
};

const registerDownloadRoute = (
  app: FastifyInstance,
  deps: TransferRoutesDeps,
): void => {
  app.get<{ Params: { id: string } }>(ROUTES.download, (request, reply) =>
    openItem(deps, {
      id: request.params.id,
      reply,
      send: (item) => {
        const startedAt = Date.now();
        reply.raw.once('finish', () => {
          deps.finishDownload.execute(item, Date.now() - startedAt);
        });
        return sendSource(
          reply.header('content-disposition', attachmentDisposition(item.name)),
          item,
          true,
        );
      },
    }),
  );
};

const registerViewRoute = (
  app: FastifyInstance,
  deps: TransferRoutesDeps,
): void => {
  app.get<{ Params: { id: string } }>(ROUTES.view, (request, reply) =>
    openItem(deps, {
      id: request.params.id,
      reply,
      send: (item) => {
        const type = viewableType(item.name);
        if (type === undefined) {
          return reply.code(415).send({ message: NOT_VIEWABLE });
        }
        return sendSource(
          reply
            .header('content-type', type)
            .header('content-disposition', inlineDisposition(item.name))
            .header('x-content-type-options', 'nosniff'),
          item,
          false,
        );
      },
    }),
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
  registerViewRoute(app, deps);
};
