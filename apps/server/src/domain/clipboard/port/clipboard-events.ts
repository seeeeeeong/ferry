export interface ClipboardEvents {
  textReceived(text: string): void;
  imageCopied(name: string): void;
}
