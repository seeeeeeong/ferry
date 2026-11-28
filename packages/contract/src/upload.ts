import { z } from 'zod';

import { receivedFileSchema } from './transfer.js';

export const UPLOAD_OFFSET_HEADER = 'upload-offset';
export const UPLOAD_CHECKSUM_HEADER = 'upload-checksum';
export const CHUNK_CONTENT_TYPE = 'application/offset+octet-stream';

const byteCount = z.number().int().nonnegative();

export const uploadPurposeSchema = z.enum(['file', 'clipboard']);

export const uploadStartSchema = z.object({
  name: z.string().min(1),
  size: byteCount,
  lastModified: byteCount,
  purpose: uploadPurposeSchema.optional(),
});

export const uploadStateSchema = z.object({
  id: z.string(),
  offset: byteCount,
});

export const chunkResultSchema = z.object({
  offset: byteCount,
  saved: receivedFileSchema.optional(),
});

export const uploadRejectionSchema = z.object({
  message: z.string(),
  offset: byteCount,
});

export const unfinishedUploadSchema = z.object({
  name: z.string(),
  size: byteCount,
  receivedBytes: byteCount,
});

export const unfinishedUploadsSchema = z.object({
  items: z.array(unfinishedUploadSchema),
});

export type UploadPurpose = z.infer<typeof uploadPurposeSchema>;
export type UploadStartDto = z.infer<typeof uploadStartSchema>;
export type UploadStateDto = z.infer<typeof uploadStateSchema>;
export type ChunkResultDto = z.infer<typeof chunkResultSchema>;
export type UploadRejectionDto = z.infer<typeof uploadRejectionSchema>;
export type UnfinishedUploadDto = z.infer<typeof unfinishedUploadSchema>;
export type UnfinishedUploadsDto = z.infer<typeof unfinishedUploadsSchema>;
