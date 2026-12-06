import { formatBytes, type RecentEntry } from '@ferry/contract';

import { el } from '../../lib/dom';

const describe = (
  entry: RecentEntry,
  nameOf: (deviceId: string | undefined) => string,
): string => {
  switch (entry.kind) {
    case 'received': {
      return `Received ${entry.name} (${formatBytes(entry.size)}) from ${nameOf(entry.deviceId)}`;
    }
    case 'sent': {
      return `${nameOf(entry.deviceId)} received ${entry.name}`;
    }
    case 'text': {
      return `Copied ${String(entry.length)} characters of text from ${nameOf(entry.deviceId)}`;
    }
    case 'image': {
      return `Copied an image from ${nameOf(entry.deviceId)}`;
    }
    case 'error': {
      return entry.message;
    }
  }
};

const timeOf = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const recentList = (
  entries: readonly RecentEntry[],
  nameOf: (deviceId: string | undefined) => string,
): HTMLElement | undefined =>
  entries.length === 0
    ? undefined
    : el('details', { className: 'recent' }, [
        el('summary', { textContent: `Recent (${String(entries.length)})` }),
        el(
          'ul',
          { className: 'recent-list' },
          entries.map((entry) =>
            el('li', { className: entry.kind === 'error' ? 'bad' : '' }, [
              el('span', { textContent: describe(entry, nameOf) }),
              el('time', { className: 'num', textContent: timeOf(entry.at) }),
            ]),
          ),
        ),
      ]);
