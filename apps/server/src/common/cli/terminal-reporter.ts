import { formatBytes, formatRate, type HostEvent } from '@skiff/contract';
import QRCode from 'qrcode';

type EventOf<T extends HostEvent['type']> = Extract<HostEvent, { type: T }>;
type Renderers = {
  [T in HostEvent['type']]: (event: EventOf<T>) => string | Promise<string>;
};

const timeOf = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const sizeAndRate = (size: number, elapsedMs: number): string =>
  `${formatBytes(size)}, ${formatRate(size, elapsedMs)}`;

const renderInvite = async (event: EventOf<'invite'>): Promise<string> => {
  const qr = await QRCode.toString(event.url, {
    type: 'terminal',
    small: true,
  });
  const alternatives =
    event.alternatives.length > 0
      ? [`Other addresses: ${event.alternatives.join(', ')}`]
      : [];
  return [
    '',
    qr,
    'Scan with your phone, or open:',
    `  ${event.url}`,
    `Network ${event.interfaceName} (${event.address}), link valid until ${timeOf(event.expiresAt)}`,
    ...alternatives,
    ...(event.remoteUrl === undefined
      ? []
      : [`From another network: ${event.remoteUrl}`]),
  ].join('\n');
};

const RENDERERS: Renderers = {
  ready: (event) =>
    [
      `Saving files from the phone to ${event.receiveDirectory}`,
      ...(event.hostUrl === undefined ? [] : [`Host screen: ${event.hostUrl}`]),
      'Drag files here and press Enter to send them to the phone.',
    ].join('\n'),
  invite: renderInvite,
  'invite-unavailable': (event) => `${event.reason} Waiting for one...`,
  'devices-changed': (event) => {
    const online = event.devices
      .filter((device) => device.state === 'online')
      .map((device) => device.name);
    return online.length > 0 ? `Connected: ${online.join(', ')}` : '';
  },
  'outbox-changed': (event) => {
    const latest = event.items.at(-1);
    return latest
      ? `Offering ${event.items.length} file(s), latest ${latest.name} (${formatBytes(latest.size)})`
      : 'Nothing is offered.';
  },
  'upload-progress': (event) =>
    event.receivedBytes === 0
      ? `Receiving ${event.name} (${formatBytes(event.totalBytes)})...`
      : '',
  'upload-ended': () => '',
  'files-received': (event) =>
    event.files
      .map(
        (file) =>
          `Received ${file.name} (${sizeAndRate(file.size, file.elapsedMs)})`,
      )
      .join('\n'),
  'download-finished': (event) =>
    `Sent ${event.name} (${sizeAndRate(event.size, event.elapsedMs)})`,
  'text-received': (event) =>
    `Copied text from the phone to the clipboard (${event.length} characters)`,
  'image-copied': (event) =>
    `Copied an image from the phone to the clipboard (${event.name})`,
  error: (event) => `Error: ${event.message}`,
};

const render = (event: HostEvent): string | Promise<string> =>
  (RENDERERS[event.type] as (event: HostEvent) => string | Promise<string>)(
    event,
  );

export const createTerminalReporter = (
  write: (text: string) => void,
): ((event: HostEvent) => void) => {
  let queue = Promise.resolve();
  return (event) => {
    queue = queue
      .then(() => render(event))
      .then((text) => {
        if (text !== '') {
          write(`${text}\n`);
        }
      });
  };
};
