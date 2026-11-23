const PATH_TOKEN = /(?:\\.|'[^']*'|"[^"]*"|[^\s'"\\])+/g;
const QUOTED_OR_ESCAPED = /\\(.)|'([^']*)'|"([^"]*)"/g;

const unquote = (token: string): string =>
  token.replaceAll(QUOTED_OR_ESCAPED, '$1$2$3');

export const parseDroppedPaths = (line: string): string[] =>
  (line.match(PATH_TOKEN) ?? []).map(unquote).filter((path) => path.length > 0);
