import type { HostEvent } from '@ferry/contract';

import type { EventStream } from '../../../common/events/event-stream.js';
import type { Sample } from '../model/measurement.js';
import type { RecordMeasurement } from '../usecase/record-measurement.js';

const samplesOf = (event: HostEvent): readonly Sample[] => {
  if (event.type === 'files-received') {
    return event.files.map((file) => ({
      direction: 'phone-to-mac',
      kind: 'file',
      bytes: file.size,
      elapsedMs: file.elapsedMs,
      label: file.name,
    }));
  }
  if (event.type === 'download-finished') {
    return [
      {
        direction: 'mac-to-phone',
        kind: 'file',
        bytes: event.size,
        elapsedMs: event.elapsedMs,
        label: event.name,
      },
    ];
  }
  return [];
};

export const recordHostTransfers = (
  host: EventStream<HostEvent>,
  record: RecordMeasurement,
): (() => void) =>
  host.subscribe((event) => {
    for (const sample of samplesOf(event)) {
      void record.execute(sample);
    }
  });
