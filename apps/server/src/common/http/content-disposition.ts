const UNSAFE_ASCII = /[^\x20-\x7e]|["\\%]/g;

const encodeRfc5987 = (value: string): string =>
  encodeURIComponent(value).replaceAll(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

const disposition = (kind: string, fileName: string): string =>
  `${kind}; filename="${fileName.replaceAll(UNSAFE_ASCII, '_')}"; filename*=UTF-8''${encodeRfc5987(fileName)}`;

export const attachmentDisposition = (fileName: string): string =>
  disposition('attachment', fileName);

export const inlineDisposition = (fileName: string): string =>
  disposition('inline', fileName);
