import {
  CHUNK_CONTENT_TYPE,
  chunkResultSchema,
  crc32,
  formatChecksum,
  ROUTES,
  UPLOAD_CHECKSUM_HEADER,
  UPLOAD_OFFSET_HEADER,
  uploadPath,
  uploadStateSchema,
  type ChunkResultDto,
  type UploadStateDto,
} from '@skiff/contract';

export interface UploadTarget {
  readonly base: string;
  readonly cookie: string;
  readonly origin?: string;
}

const headersOf = (
  target: UploadTarget,
  extra: Record<string, string>,
): Record<string, string> => ({
  cookie: target.cookie,
  ...(target.origin === undefined ? {} : { origin: target.origin }),
  ...extra,
});

export const startUpload = async (
  target: UploadTarget,
  file: {
    name: string;
    size: number;
    lastModified?: number;
    purpose?: 'file' | 'clipboard';
  },
): Promise<Response> =>
  fetch(`${target.base}${ROUTES.uploads}`, {
    method: 'POST',
    headers: headersOf(target, { 'content-type': 'application/json' }),
    body: JSON.stringify({ lastModified: 0, ...file }),
  });

export const sendChunk = async (
  target: UploadTarget,
  chunk: {
    id: string;
    offset: number;
    bytes: Uint8Array<ArrayBuffer>;
    checksum?: string;
  },
): Promise<Response> =>
  fetch(`${target.base}${uploadPath(chunk.id)}`, {
    method: 'PATCH',
    headers: headersOf(target, {
      'content-type': CHUNK_CONTENT_TYPE,
      [UPLOAD_OFFSET_HEADER]: String(chunk.offset),
      [UPLOAD_CHECKSUM_HEADER]:
        chunk.checksum ?? formatChecksum(crc32(chunk.bytes)),
    }),
    body: chunk.bytes,
  });

export const readState = async (response: Response): Promise<UploadStateDto> =>
  uploadStateSchema.parse(await response.json());

export const readChunk = async (response: Response): Promise<ChunkResultDto> =>
  chunkResultSchema.parse(await response.json());

export const uploadWhole = async (
  target: UploadTarget,
  name: string,
  text: string,
): Promise<ChunkResultDto> => {
  const bytes = new TextEncoder().encode(text);
  const { id } = await readState(
    await startUpload(target, { name, size: bytes.byteLength }),
  );
  return readChunk(await sendChunk(target, { id, offset: 0, bytes }));
};
