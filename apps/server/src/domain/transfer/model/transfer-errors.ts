export class OutboxItemNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`Nothing is offered under ${id}.`);
    this.name = 'OutboxItemNotFoundError';
  }
}

export class NotAFileError extends Error {
  constructor(readonly path: string) {
    super(`${path} is not a file.`);
    this.name = 'NotAFileError';
  }
}

export class NoAvailableNameError extends Error {
  constructor(readonly fileName: string) {
    super(`No free name is left for ${fileName}.`);
    this.name = 'NoAvailableNameError';
  }
}
