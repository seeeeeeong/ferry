export type FileKind =
  'image' | 'video' | 'audio' | 'document' | 'text' | 'archive' | 'other';

const KINDS: Readonly<Record<string, FileKind>> = {
  heic: 'image',
  heif: 'image',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  gif: 'image',
  webp: 'image',
  svg: 'image',
  mov: 'video',
  mp4: 'video',
  m4v: 'video',
  webm: 'video',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  aac: 'audio',
  pdf: 'document',
  doc: 'document',
  docx: 'document',
  pages: 'document',
  key: 'document',
  ppt: 'document',
  pptx: 'document',
  xls: 'document',
  xlsx: 'document',
  numbers: 'document',
  txt: 'text',
  md: 'text',
  csv: 'text',
  json: 'text',
  zip: 'archive',
  gz: 'archive',
  tar: 'archive',
  rar: 'archive',
  '7z': 'archive',
  dmg: 'archive',
};

export const fileKind = (fileName: string): FileKind => {
  const dot = fileName.lastIndexOf('.');
  return dot > 0
    ? (KINDS[fileName.slice(dot + 1).toLowerCase()] ?? 'other')
    : 'other';
};
