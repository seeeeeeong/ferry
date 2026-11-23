import { hostCommandSchema, type HostCommand } from '@localdrop/contract';

const parseJson = (line: string): unknown => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

export const parseHostCommand = (line: string): HostCommand | undefined =>
  hostCommandSchema.safeParse(parseJson(line)).data;
