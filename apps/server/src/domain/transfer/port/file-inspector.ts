export interface FileInfo {
  readonly isFile: boolean;
  readonly size: number;
}

export interface FileInspector {
  inspect(path: string): Promise<FileInfo | undefined>;
}
