export interface Clipboard {
  read(): Promise<string>;
  write(text: string): Promise<void>;
  writeImage(path: string): Promise<void>;
}
