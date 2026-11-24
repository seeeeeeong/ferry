import {
  errorSchema,
  outboxSchema,
  receiveFolderSchema,
  ROUTES,
  textMessageSchema,
  uploadResultSchema,
  type OutboxDto,
  type UploadResultDto,
} from '@ferry/contract';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface UploadProgress {
  readonly loaded: number;
  readonly total: number;
}

const errorMessage = (body: unknown, status: number): string =>
  errorSchema.safeParse(body).data?.message ?? `Request failed (${status})`;

const readJson = async (response: Response): Promise<unknown> => {
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new HttpError(response.status, errorMessage(body, response.status));
  }
  return body;
};

export const fetchOutbox = async (): Promise<OutboxDto> =>
  outboxSchema.parse(await readJson(await fetch(ROUTES.outbox)));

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

export const uploadFiles = (
  files: readonly File[],
  onProgress: (progress: UploadProgress) => void,
): Promise<UploadResultDto> =>
  new Promise((resolve, reject) => {
    const form = new FormData();
    for (const file of files) {
      form.append('file', file, file.name);
    }
    const request = new XMLHttpRequest();
    request.open('POST', ROUTES.files);
    request.responseType = 'json';
    request.upload.addEventListener('progress', (event) => {
      onProgress({ loaded: event.loaded, total: event.total });
    });
    request.addEventListener('load', () => {
      if (request.status === 200) {
        resolve(uploadResultSchema.parse(request.response));
        return;
      }
      reject(
        new HttpError(
          request.status,
          errorMessage(request.response, request.status),
        ),
      );
    });
    request.addEventListener('error', () => {
      reject(new Error('The upload was interrupted.'));
    });
    request.send(form);
  });
