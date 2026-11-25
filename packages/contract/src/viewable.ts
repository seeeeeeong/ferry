const VIEWABLE_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  txt: 'text/plain; charset=utf-8',
};

export const viewableType = (name: string): string | undefined => {
  const dot = name.lastIndexOf('.');
  return dot < 1
    ? undefined
    : VIEWABLE_TYPES[name.slice(dot + 1).toLowerCase()];
};
