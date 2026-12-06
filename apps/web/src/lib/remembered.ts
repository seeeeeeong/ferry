const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
};

export const isRemembered = (key: string): boolean => read(key) === '1';

export const remember = (key: string): void => {
  write(key, '1');
};

export const rememberedSet = (key: string): Set<string> => {
  const value = read(key);
  return new Set(value === null || value === '' ? [] : value.split('\n'));
};

export const saveSet = (key: string, values: ReadonlySet<string>): void => {
  write(key, [...values].join('\n'));
};
