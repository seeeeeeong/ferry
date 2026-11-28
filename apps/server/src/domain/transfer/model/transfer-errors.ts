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

export class NotEnoughSpaceError extends Error {
  constructor(
    readonly needed: number,
    readonly available: number,
  ) {
    super('The Mac does not have enough free space for this file.');
    this.name = 'NotEnoughSpaceError';
  }
}

export class UploadNotFoundError extends Error {
  constructor(readonly id: string) {
    super('This upload is gone. Pick the file again.');
    this.name = 'UploadNotFoundError';
  }
}

export abstract class UploadRejectedError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message);
  }
}

export class UploadOffsetError extends UploadRejectedError {
  constructor(offset: number) {
    super(`The Mac has ${String(offset)} bytes of this file.`, offset);
    this.name = 'UploadOffsetError';
  }
}

export class UploadBusyError extends UploadRejectedError {
  constructor(offset: number) {
    super('Another part of this file is still being written.', offset);
    this.name = 'UploadBusyError';
  }
}

export class UploadChecksumError extends UploadRejectedError {
  constructor(offset: number) {
    super('A part of this file arrived damaged.', offset);
    this.name = 'UploadChecksumError';
  }
}

export class UploadOverflowError extends UploadRejectedError {
  constructor(offset: number) {
    super('More bytes arrived than the file holds.', offset);
    this.name = 'UploadOverflowError';
  }
}

export class UploadIncompleteError extends UploadRejectedError {
  constructor(offset: number) {
    super('Part of this file did not arrive.', offset);
    this.name = 'UploadIncompleteError';
  }
}
