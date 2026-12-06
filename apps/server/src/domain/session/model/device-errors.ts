export class DeviceNotFoundError extends Error {
  constructor(id: string) {
    super(`No remembered device has the id ${id}.`);
    this.name = 'DeviceNotFoundError';
  }
}
