import { describe, expect, it } from 'vitest';

import { MemoryOutbox } from '../../../../../src/domain/transfer/adapter/memory-outbox.js';
import {
  NotAFileError,
  OutboxItemNotFoundError,
} from '../../../../../src/domain/transfer/model/transfer-errors.js';
import type {
  OutboxItem,
  ReceivedFile,
} from '../../../../../src/domain/transfer/model/transfer-file.js';
import type { TransferEvents } from '../../../../../src/domain/transfer/port/transfer-events.js';
import { FinishDownload } from '../../../../../src/domain/transfer/usecase/finish-download.js';
import { ListOutbox } from '../../../../../src/domain/transfer/usecase/list-outbox.js';
import { OfferFile } from '../../../../../src/domain/transfer/usecase/offer-file.js';
import { OpenDownload } from '../../../../../src/domain/transfer/usecase/open-download.js';
import { WithdrawOffer } from '../../../../../src/domain/transfer/usecase/withdraw-offer.js';
import { ManualClock } from '../../../../support/fakes.js';

class RecordingEvents implements TransferEvents {
  readonly received: (readonly ReceivedFile[])[] = [];
  readonly outboxes: (readonly OutboxItem[])[] = [];

  uploadProgressed(): void {
    return undefined;
  }

  uploadEnded(): void {
    return undefined;
  }

  filesReceived(files: readonly ReceivedFile[]): void {
    this.received.push(files);
  }

  readonly finished: string[] = [];

  outboxChanged(items: readonly OutboxItem[]): void {
    this.outboxes.push(items);
  }

  downloadFinished(item: OutboxItem, receipt: { deviceId: string }): void {
    this.finished.push(`${item.id} by ${receipt.deviceId}`);
  }
}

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
      outbox,
      openDownload: new OpenDownload(outbox),
      listOutbox: new ListOutbox(outbox),
      withdrawOffer: new WithdrawOffer({ outbox, events }),
      finishDownload: new FinishDownload({ outbox, events }),
    };
  };

  it('offers a file and finds it for download', async () => {
    const { events, offerFile, openDownload } = setup({
      isFile: true,
      size: 42,
    });

    const item = await offerFile.execute({ path: '/Users/me/Movies/trip.mov' });

    expect(item).toMatchObject({ id: 'id-1', name: 'trip.mov', size: 42 });
    expect(events.outboxes).toEqual([[item]]);
    expect(openDownload.execute({ id: 'id-1', deviceId: 'phone' })).toBe(item);
  });

  it('shows a file offered to one device only to that device', async () => {
    const { offerFile, openDownload, listOutbox } = setup({
      isFile: true,
      size: 1,
    });
    await offerFile.execute({ path: '/tmp/a.txt', target: 'ipad' });

    expect(listOutbox.execute('ipad')).toHaveLength(1);
    expect(listOutbox.execute('phone')).toEqual([]);
    expect(() =>
      openDownload.execute({ id: 'id-1', deviceId: 'phone' }),
    ).toThrow(OutboxItemNotFoundError);
  });

  it('refuses folders and missing paths', async () => {
    await expect(
      setup({ isFile: false, size: 0 }).offerFile.execute({ path: '/tmp' }),
    ).rejects.toBeInstanceOf(NotAFileError);
    await expect(
      setup(undefined).offerFile.execute({ path: '/nope' }),
    ).rejects.toBeInstanceOf(NotAFileError);
  });

  it('withdraws an offer and reports the shorter outbox', async () => {
    const { events, offerFile, withdrawOffer, openDownload } = setup({
      isFile: true,
      size: 1,
    });
    await offerFile.execute({ path: '/tmp/a.txt' });

    withdrawOffer.execute('id-1');

    expect(events.outboxes.at(-1)).toEqual([]);
    expect(() =>
      openDownload.execute({ id: 'id-1', deviceId: 'phone' }),
    ).toThrow(OutboxItemNotFoundError);
    expect(() => {
      withdrawOffer.execute('id-1');
    }).toThrow(OutboxItemNotFoundError);
  });

  it('reports a finished download and remembers who received it once', async () => {
    const { events, offerFile, finishDownload, outbox } = setup({
      isFile: true,
      size: 1,
    });
    const item = await offerFile.execute({ path: '/tmp/a.txt' });

    finishDownload.execute(item, { elapsedMs: 120, deviceId: 'phone' });
    finishDownload.execute(item, { elapsedMs: 90, deviceId: 'phone' });

    expect(events.finished).toEqual(['id-1 by phone', 'id-1 by phone']);
    expect(outbox.find('id-1')?.receivedBy).toEqual(['phone']);
    expect(events.outboxes).toHaveLength(2);
  });
});
