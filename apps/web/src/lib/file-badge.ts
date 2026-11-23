const MAX_BADGE_LENGTH = 4;
const FALLBACK_BADGE = 'FILE';

export const fileBadge = (fileName: string): string => {
  const dot = fileName.lastIndexOf('.');
  const extension = dot > 0 ? fileName.slice(dot + 1) : '';
  return extension === ''
    ? FALLBACK_BADGE
    : extension.slice(0, MAX_BADGE_LENGTH).toUpperCase();
};
