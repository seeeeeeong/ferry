const CONTROL_CHARACTERS = /\p{Cc}/gu;
const RESERVED_NAMES = new Set(['', '.', '..']);

export const FALLBACK_FILE_NAME = 'untitled';
export const MAX_NAME_ATTEMPTS = 1000;

export const sanitizeFileName = (raw: string): string | undefined => {
  const lastSegment = raw.replaceAll('\\', '/').split('/').pop() ?? '';
  const clean = lastSegment.replaceAll(CONTROL_CHARACTERS, '').trim();
  return RESERVED_NAMES.has(clean) ? undefined : clean;
};

export const numberedName = (name: string, attempt: number): string => {
  if (attempt === 0) {
    return name;
  }
  const dot = name.lastIndexOf('.');
  const hasExtension = dot > 0;
  const stem = hasExtension ? name.slice(0, dot) : name;
  const extension = hasExtension ? name.slice(dot) : '';
  return `${stem} (${attempt})${extension}`;
};
