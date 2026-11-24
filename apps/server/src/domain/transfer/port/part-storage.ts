export interface WrittenChunk {
  readonly bytes: number;
  readonly checksum: number;
}

export interface ChunkWrite {
  readonly id: string;
  readonly offset: number;
  readonly limit: number;
  readonly content: AsyncIterable<Uint8Array>;
}

export type PublishResult = 'published' | 'name-taken';

export interface PartStorage {
  create(id: string): Promise<void>;
  write(chunk: ChunkWrite): Promise<WrittenChunk>;
  truncate(id: string, length: number): Promise<void>;
  publish(id: string, name: string): Promise<PublishResult>;
  remove(id: string): Promise<void>;
}
