import { describe, expect, it } from 'vitest';

import { MemoryOutbox } from '../../../../../src/domain/transfer/adapter/memory-outbox.js';
import {
  NotAFileError,
  OutboxItemNotFoundError,
} from '../../../../../src/domain/transfer/model/transfer-errors.js';
import type {
  IncomingFile,
  OutboxItem,
  ReceivedFile,
} from '../../../../../src/domain/transfer/model/transfer-file.js';
import type {
  CreateFileResult,
  FileStorage,
} from '../../../../../src/domain/transfer/port/file-storage.js';
import type { TransferEvents } from '../../../../../src/domain/transfer/port/transfer-events.js';
import { FinishDownload } from '../../../../../src/domain/transfer/usecase/finish-download.js';
import { OfferFile } from '../../../../../src/domain/transfer/usecase/offer-file.js';
import { OpenDownload } from '../../../../../src/domain/transfer/usecase/open-download.js';
import { ReceiveFiles } from '../../../../../src/domain/transfer/usecase/receive-files.js';
import { WithdrawOffer } from '../../../../../src/domain/transfer/usecase/withdraw-offer.js';
import { chunks, ManualClock } from '../../../../support/fakes.js';

class TakenNamesStorage implements FileStorage {
  readonly saved = new Map<string, string>();

  constructor(private readonly taken: Set<string>) {}

  async createNew(
    name: string,
    content: AsyncIterable<Uint8Array>,
  ): Promise<CreateFileResult> {
    if (this.taken.has(name) || this.saved.has(name)) {
      return { status: 'name-taken' };
    }
    let text = '';
    for await (const chunk of content) {
      text += new TextDecoder().decode(chunk);
    }
    this.saved.set(name, text);
    return { status: 'saved', size: text.length };
  }
}

class RecordingEvents implements TransferEvents {
  readonly received: (readonly ReceivedFile[])[] = [];
  readonly outboxes: (readonly OutboxItem[])[] = [];

  filesReceived(files: readonly ReceivedFile[]): void {
    this.received.push(files);
  }

  readonly finished: string[] = [];

  outboxChanged(items: readonly OutboxItem[]): void {
    this.outboxes.push(items);
  }

  downloadFinished(item: OutboxItem): void {
    this.finished.push(item.id);
  }
}

async function* files(...items: IncomingFile[]): AsyncIterable<IncomingFile> {
  yield* items;
}

describe('ReceiveFiles', () => {
  it('saves under a free name and reports what was received', async () => {
    const storage = new TakenNamesStorage(new Set(['a.mov', 'a (1).mov']));
    const events = new RecordingEvents();
    const receiveFiles = new ReceiveFiles({
      storage,
      events,
      clock: new ManualClock(),
    });

    const received = await receiveFiles.execute(
      files(
        { fileName: '../a.mov', content: chunks('hello') },
        { fileName: '..', content: chunks('x') },
      ),
    );

    expect(received.map((file) => file.name)).toEqual([
      'a (2).mov',
      'untitled',
    ]);
    expect(storage.saved.get('a (2).mov')).toBe('hello');
    expect(events.received).toEqual([received]);
  });

  it('stays quiet when nothing was uploaded', async () => {
    const events = new RecordingEvents();
    const receiveFiles = new ReceiveFiles({
      storage: new TakenNamesStorage(new Set()),
      events,
      clock: new ManualClock(),
    });

    expect(await receiveFiles.execute(files())).toEqual([]);
    expect(events.received).toEqual([]);
  });
});

describe('OfferFile and OpenDownload', () => {
  const setup = (info: { isFile: boolean; size: number } | undefined) => {
    const outbox = new MemoryOutbox();
    const events = new RecordingEvents();
    const offerFile = new OfferFile({
      outbox,
      inspector: { inspect: async () => info },
      ids: { next: () => 'id-1' },
      events,
      clock: new ManualClock(),
    });
    return {
      events,
      offerFile,
      openDownload: new OpenDownload(outbox),
      withdrawOffer: new WithdrawOffer({ outbox, events }),
      finishDownload: new FinishDownload(events),
    };
  };

  it('offers a file and finds it for download', async () => {
    const { events, offerFile, openDownload } = setup({
      isFile: true,
      size: 42,
    });

    const item = await offerFile.execute('/Users/me/Movies/trip.mov');

    expect(item).toMatchObject({ id: 'id-1', name: 'trip.mov', size: 42 });
    expect(events.outboxes).toEqual([[item]]);
    expect(openDownload.execute('id-1')).toBe(item);
  });

  it('refuses folders and missing paths', async () => {
    await expect(
      setup({ isFile: false, size: 0 }).offerFile.execute('/tmp'),
    ).rejects.toBeInstanceOf(NotAFileError);
    await expect(
      setup(undefined).offerFile.execute('/nope'),
    ).rejects.toBeInstanceOf(NotAFileError);
  });

  it('withdraws an offer and reports the shorter outbox', async () => {
    const { events, offerFile, withdrawOffer, openDownload } = setup({
      isFile: true,
      size: 1,
    });
    await offerFile.execute('/tmp/a.txt');

    withdrawOffer.execute('id-1');

    expect(events.outboxes.at(-1)).toEqual([]);
    expect(() => openDownload.execute('id-1')).toThrow(OutboxItemNotFoundError);
    expect(() => {
      withdrawOffer.execute('id-1');
    }).toThrow(OutboxItemNotFoundError);
  });

  it('reports a finished download', async () => {
    const { events, offerFile, finishDownload } = setup({
      isFile: true,
      size: 1,
    });
    const item = await offerFile.execute('/tmp/a.txt');

    finishDownload.execute(item, 120);

    expect(events.finished).toEqual(['id-1']);
  });
});
