import {
  CHUNK_CONTENT_TYPE,
  formatBytes,
  parseChecksum,
  ROUTES,
  UPLOAD_CHECKSUM_HEADER,
  UPLOAD_OFFSET_HEADER,
  uploadStartSchema,
  type ChunkResultDto,
  type UnfinishedUploadsDto,
  type UploadStateDto,
} from '@ferry/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { deviceOf } from '../../../common/http/request-device.js';
import { totalBytes } from '../model/byte-ranges.js';
import {
  NotEnoughSpaceError,
  UploadChecksumError,
  UploadNotFoundError,
  UploadOverflowError,
  UploadRejectedError,
} from '../model/transfer-errors.js';
import { resumeOffset } from '../model/upload-session.js';
import type { AppendChunk } from '../usecase/append-chunk.js';
import type { CancelUpload } from '../usecase/cancel-upload.js';
import type { ListUnfinishedUploads } from '../usecase/list-unfinished-uploads.js';
import type { StartUpload } from '../usecase/start-upload.js';
import { toReceivedFileDto } from './transfer-dto.js';

export interface UploadRoutesDeps {
  readonly startUpload: StartUpload;
  readonly appendChunk: AppendChunk;
  readonly cancelUpload: CancelUpload;
  readonly listUnfinished: ListUnfinishedUploads;
}

type UploadRequest = FastifyRequest<{
  Params: { id: string };
  Body: AsyncIterable<Uint8Array>;
}>;

const BAD_START = 'Send the file name, size and modification time.';
const BAD_OFFSET = `Send the ${UPLOAD_OFFSET_HEADER} and content-length headers.`;

const rejectionStatus = (error: UploadRejectedError): number => {
  if (error instanceof UploadChecksumError) {
    return 422;
  }
  return error instanceof UploadOverflowError ? 413 : 409;
};

const spaceMessage = (error: NotEnoughSpaceError): string =>
  `The Mac has ${formatBytes(error.available)} free and this file needs ${formatBytes(error.needed)}.`;

const startUpload = async (
  deps: UploadRoutesDeps,
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const parsed = uploadStartSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ message: BAD_START });
  }
  try {
    const deviceId = deviceOf(request);
    const session = await deps.startUpload.execute({
      ...parsed.data,
      ...(deviceId === undefined ? {} : { deviceId }),
    });
    const state: UploadStateDto = {
      id: session.id,
      offset: resumeOffset(session),
    };
    return await reply.send(state);
  } catch (error) {
    if (error instanceof NotEnoughSpaceError) {
      return reply.code(507).send({ message: spaceMessage(error) });
    }
    throw error;
  }
};

const offsetOf = (request: FastifyRequest): number | undefined => {
  const offset = Number(request.headers[UPLOAD_OFFSET_HEADER]);
  return Number.isSafeInteger(offset) && offset >= 0 ? offset : undefined;
};

const lengthOf = (request: FastifyRequest): number | undefined => {
  const length = Number(request.headers['content-length']);
  return Number.isSafeInteger(length) && length >= 0 ? length : undefined;
};

const checksumOf = (request: FastifyRequest): number | undefined => {
  const value = request.headers[UPLOAD_CHECKSUM_HEADER];
  return parseChecksum(typeof value === 'string' ? value : undefined);
};

const sendFailure = (reply: FastifyReply, error: unknown) => {
  if (error instanceof UploadNotFoundError) {
    return reply.code(404).send({ message: error.message });
  }
  if (error instanceof UploadRejectedError) {
    return reply
      .code(rejectionStatus(error))
      .send({ message: error.message, offset: error.offset });
  }
  throw error;
};

const appendChunk = async (
  deps: UploadRoutesDeps,
  request: UploadRequest,
  reply: FastifyReply,
) => {
  const offset = offsetOf(request);
  const length = lengthOf(request);
  if (offset === undefined || length === undefined) {
    return reply.code(400).send({ message: BAD_OFFSET });
  }
  try {
    const outcome = await deps.appendChunk.execute({
      id: request.params.id,
      offset,
      length,
      checksum: checksumOf(request),
      content: request.body,
    });
    const result: ChunkResultDto = {
      offset: outcome.offset,
      saved: outcome.saved && toReceivedFileDto(outcome.saved),
    };
    return await reply.send(result);
  } catch (error) {
    return sendFailure(reply, error);
  }
};

export const registerUploadRoutes = (
  app: FastifyInstance,
  deps: UploadRoutesDeps,
): void => {
  app.get(ROUTES.uploads, (): Promise<UnfinishedUploadsDto> =>
    Promise.resolve({
      items: deps.listUnfinished.execute().map((session) => ({
        name: session.name,
        size: session.size,
        receivedBytes: totalBytes(session.received),
      })),
    }),
  );

  app.post(ROUTES.uploads, (request, reply) =>
    startUpload(deps, request, reply),
  );

  void app.register((scope, _options, ready) => {
    scope.addContentTypeParser(
      CHUNK_CONTENT_TYPE,
      (_request, payload, done) => {
        done(null, payload);
      },
    );
    scope.patch(ROUTES.upload, (request: UploadRequest, reply) =>
      appendChunk(deps, request, reply),
    );
    ready();
  });

  app.delete<{ Params: { id: string } }>(
    ROUTES.upload,
    async (request, reply) => {
      await deps.cancelUpload.execute(request.params.id);
      return reply.code(204).send();
    },
  );
};
