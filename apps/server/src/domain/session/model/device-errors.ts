export class DeviceNotFoundError extends Error {
  constructor(id: string) {
    super(`No remembered device has the id ${id}.`);
    this.name = 'DeviceNotFoundError';
  }
}

export class TooManyAccessRequestsError extends Error {
  constructor() {
    super(
      'Too many devices are waiting for the Mac to approve them. Try again in two minutes.',
    );
    this.name = 'TooManyAccessRequestsError';
  }
}
