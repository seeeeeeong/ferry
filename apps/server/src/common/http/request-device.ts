import type { FastifyRequest } from 'fastify';

const devices = new WeakMap<FastifyRequest, string>();

export const setRequestDevice = (
  request: FastifyRequest,
  deviceId: string,
): void => {
  devices.set(request, deviceId);
};

export const deviceOf = (request: FastifyRequest): string | undefined =>
  devices.get(request);

export const requireDevice = (request: FastifyRequest): string => {
  const deviceId = devices.get(request);
  if (deviceId === undefined) {
    throw new Error('This request has no device.');
  }
  return deviceId;
};
