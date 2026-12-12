import {
  ROUTES,
  TEXT_MAX_LENGTH,
  textMessageSchema,
  type TextMessageDto,
} from '@skiff/contract';
import type { FastifyInstance } from 'fastify';

import { deviceOf } from '../../../common/http/request-device.js';
import type { ReceiveText } from '../usecase/receive-text.js';
import type { ShareText } from '../usecase/share-text.js';

export interface ClipboardRoutesDeps {
  readonly receiveText: ReceiveText;
  readonly shareText: ShareText;
}

const MAX_UTF8_BYTES_PER_CHARACTER = 4;

export const registerClipboardRoutes = (
  app: FastifyInstance,
  deps: ClipboardRoutesDeps,
): void => {
  app.post(
    ROUTES.text,
    { bodyLimit: TEXT_MAX_LENGTH * MAX_UTF8_BYTES_PER_CHARACTER + 1024 },
    async (request, reply) => {
      const parsed = textMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ message: 'Send some text to copy.' });
      }
      await deps.receiveText.execute({
        text: parsed.data.text,
        deviceId: deviceOf(request),
      });
      return reply.code(204).send();
    },
  );

  app.get(ROUTES.clipboard, async (): Promise<TextMessageDto> => ({
    text: await deps.shareText.execute(),
  }));
};
