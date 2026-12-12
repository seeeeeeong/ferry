import {
  errorSchema,
  outboxSchema,
  receiveFolderSchema,
  ROUTES,
  textMessageSchema,
  unfinishedUploadsSchema,
  type OutboxDto,
  type UnfinishedUploadDto,
} from '@skiff/contract';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

const errorMessage = (body: unknown, status: number): string =>
  errorSchema.safeParse(body).data?.message ?? `Request failed (${status})`;

export const readJson = async (response: Response): Promise<unknown> => {
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new HttpError(response.status, errorMessage(body, response.status));
  }
  return body;
};

export const fetchOutbox = async (): Promise<OutboxDto> =>
  outboxSchema.parse(await readJson(await fetch(ROUTES.outbox)));

export const fetchUnfinishedUploads = async (): Promise<
  readonly UnfinishedUploadDto[]
> =>
  unfinishedUploadsSchema.parse(await readJson(await fetch(ROUTES.uploads)))
    .items;

export const fetchReceiveFolder = async (): Promise<string> =>
  receiveFolderSchema.parse(await readJson(await fetch(ROUTES.receiveFolder)))
    .name;

export const fetchMacClipboard = async (): Promise<string> =>
  textMessageSchema.parse(await readJson(await fetch(ROUTES.clipboard))).text;

export const sendText = async (text: string): Promise<void> => {
  const response = await fetch(ROUTES.text, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    await readJson(response);
  }
};
