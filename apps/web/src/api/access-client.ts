import {
  accessStateSchema,
  handoffSchema,
  helloSchema,
  ROUTES,
  type AccessStateDto,
  type HelloDto,
} from '@skiff/contract';

import { readJson } from './http-client';

const PING_TIMEOUT_MS = 1500;
const IP_HOST = /^(\d{1,3}\.){3}\d{1,3}$|^\[[\da-f:]+\]$/i;

export const fetchAccess = async (): Promise<AccessStateDto> =>
  accessStateSchema.parse(await readJson(await fetch(ROUTES.access)));

export const requestAccess = async (): Promise<AccessStateDto> =>
  accessStateSchema.parse(
    await readJson(await fetch(ROUTES.access, { method: 'POST' })),
  );

export const fetchHello = async (): Promise<HelloDto> =>
  helloSchema.parse(await readJson(await fetch(ROUTES.hello)));

const canReach = async (base: string): Promise<boolean> => {
  try {
    await fetch(`${base}${ROUTES.ping}`, {
      mode: 'no-cors',
      cache: 'no-store',
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
};

export const isOnIpAddress = (hostname: string): boolean =>
  IP_HOST.test(hostname);

export const findHandoff = async (
  hello: HelloDto,
): Promise<string | undefined> => {
  if (hello.localUrl === undefined || !(await canReach(hello.localUrl))) {
    return undefined;
  }
  const response = await fetch(ROUTES.handoff, { method: 'POST' });
  return handoffSchema.parse(await readJson(response)).url;
};
