import { dirname, basename } from 'node:path';

import type { MultipartFile } from '@fastify/multipart';
import {
  formatBytes,
  formatRate,
  ROUTES,
  type OutboxDto,
  type UploadResultDto,
} from '@localdrop/contract';
import type { FastifyInstance } from 'fastify';

import { attachmentDisposition } from '../../../common/http/content-disposition.js';
import { OutboxItemNotFoundError } from '../model/transfer-errors.js';
import type { IncomingFile } from '../model/transfer-file.js';
import type { ListOutbox } from '../usecase/list-outbox.js';
import type { OpenDownload } from '../usecase/open-download.js';
import type { ReceiveFiles } from '../usecase/receive-files.js';
import { toOutboxItemDto, toReceivedFileDto } from './transfer-dto.js';

export interface TransferRoutesDeps {
  readonly receiveFiles: ReceiveFiles;
  readonly listOutbox: ListOutbox;
  readonly openDownload: OpenDownload;
  readonly log: (line: string) => void;
}

async function* incomingFiles(
  parts: AsyncIterable<MultipartFile>,
): AsyncIterable<IncomingFile> {
  for await (const part of parts) {
    yield { fileName: part.filename, content: part.file };
  }
}

export const registerTransferRoutes = (
  app: FastifyInstance,
  deps: TransferRoutesDeps,
): void => {
  app.post(ROUTES.files, async (request): Promise<UploadResultDto> => {
    const received = await deps.receiveFiles.execute(
      incomingFiles(request.files()),
    );
    return { saved: received.map(toReceivedFileDto) };
  });

  app.get(ROUTES.outbox, (): Promise<OutboxDto> =>
    Promise.resolve({
      items: deps.listOutbox.execute().map(toOutboxItemDto),
    }),
  );

  app.get<{ Params: { id: string } }>(
    ROUTES.download,
    async (request, reply) => {
      try {
        const item = deps.openDownload.execute(request.params.id);
        const startedAt = Date.now();
        reply.raw.once('finish', () => {
          deps.log(
            `Sent ${item.name} (${formatBytes(item.size)}, ${formatRate(item.size, Date.now() - startedAt)})`,
          );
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
