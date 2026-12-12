import type { ReceivedFileDto } from '@skiff/contract';

import { ByteBudget } from '../lib/byte-budget';
import { FileTransfer, type TransferJob } from './file-transfer';
import {
  ConnectionLostError,
  putChunk,
  UploadCancelledError,
  type Chunk,
} from './upload-transport';

export interface UploadBatch {
  readonly jobs: readonly TransferJob[];
  readonly signal: AbortSignal;
  readonly onSent: (bytes: number) => void;
}

const WORKERS = 4;
const BUDGET_BYTES = 16 * 1024 * 1024;

const wait = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new UploadCancelledError());
      },
      { once: true },
    );
  });

const asError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

export class UploadQueue {
  private readonly transfers: FileTransfer[];
  private readonly budget = new ByteBudget(BUDGET_BYTES);
  private readonly halt = new AbortController();
  private cursor = 0;
  private failure: Error | undefined;

  constructor(private readonly batch: UploadBatch) {
    this.transfers = batch.jobs.map((job) => new FileTransfer(job));
    if (batch.signal.aborted) {
      this.halt.abort();
    }
    batch.signal.addEventListener(
      'abort',
      () => {
        this.halt.abort();
      },
      { once: true },
    );
  }

  async run(): Promise<ReceivedFileDto[]> {
    await Promise.all(
      Array.from({ length: WORKERS }, () =>
        this.work().catch((error: unknown) => {
          this.failure ??= asError(error);
          this.halt.abort();
        }),
      ),
    );
    if (this.failure) {
      if (this.failure instanceof UploadCancelledError) {
        for (const transfer of this.transfers) {
          transfer.discard();
        }
      }
      throw this.failure;
    }
    return this.transfers.map((transfer) => transfer.result());
  }

  private async work(): Promise<void> {
    for (
      let transfer = this.transfers[this.cursor];
      transfer;
      transfer = this.transfers[this.cursor]
    ) {
      const offset = await transfer.claim();
      this.report();
      if (offset === undefined) {
        this.pass(transfer);
      } else {
        await this.carry(transfer, offset);
      }
    }
  }

  private pass(transfer: FileTransfer): void {
    if (this.transfers[this.cursor] === transfer) {
      this.cursor += 1;
    }
  }

  private async carry(transfer: FileTransfer, offset: number): Promise<void> {
    const length = transfer.chunkLength(offset);
    await this.budget.acquire(length);
    try {
      if (this.halt.signal.aborted) {
        throw new UploadCancelledError();
      }
      await this.deliver(transfer, await transfer.read(offset));
    } finally {
      this.budget.release(length);
    }
  }

  private async deliver(transfer: FileTransfer, chunk: Chunk): Promise<void> {
    while (!(await this.attempt(transfer, chunk))) {
      const delay = transfer.backoff();
      if (delay === undefined) {
        throw new ConnectionLostError();
      }
      await wait(delay, this.halt.signal);
    }
  }

  private async attempt(
    transfer: FileTransfer,
    chunk: Chunk,
  ): Promise<boolean> {
    try {
      const response = await putChunk({
        id: transfer.sessionId,
        chunk,
        signal: this.halt.signal,
        onSent: (sent) => {
          transfer.track(chunk.offset, sent);
          this.report();
        },
      });
      const accepted = transfer.accept(chunk, response);
      if (accepted) {
        this.report();
      }
      return accepted;
    } catch (error) {
      if (error instanceof ConnectionLostError) {
        return false;
      }
      throw error;
    } finally {
      transfer.untrack(chunk.offset);
    }
  }

  private report(): void {
    this.batch.onSent(
      this.transfers.reduce((sum, transfer) => sum + transfer.sent(), 0),
    );
  }
}
