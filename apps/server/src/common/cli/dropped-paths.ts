const PATH_TOKEN = /(?:\\.|'[^']*'|"[^"]*"|[^\s'"\\])+/g;
const QUOTED_OR_ESCAPED = /\\(.)|'([^']*)'|"([^"]*)"/g;

const unquote = (token: string): string =>
  token.replace(
    QUOTED_OR_ESCAPED,
    (_match, escaped?: string, singleQuoted?: string, doubleQuoted?: string) =>
      escaped ?? singleQuoted ?? doubleQuoted ?? '',
  );

export const parseDroppedPaths = (line: string): string[] =>
  (line.match(PATH_TOKEN) ?? []).map(unquote).filter((path) => path.length > 0);
