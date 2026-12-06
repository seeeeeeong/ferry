export interface ClipboardEvents {
  textReceived(text: string, deviceId: string | undefined): void;
  imageCopied(name: string, deviceId: string | undefined): void;
}
