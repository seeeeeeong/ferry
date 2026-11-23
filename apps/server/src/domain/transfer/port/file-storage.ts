export type CreateFileResult =
  | { readonly status: 'saved'; readonly size: number }
  | { readonly status: 'name-taken' };

export interface FileStorage {
  createNew(
    name: string,
    content: AsyncIterable<Uint8Array>,
  ): Promise<CreateFileResult>;
}
