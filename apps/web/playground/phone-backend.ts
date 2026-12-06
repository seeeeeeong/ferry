import { ROUTES } from '@ferry/contract';

import {
  applyTheme,
  installEventSource,
  installFetch,
  prefixRoute,
  readParams,
  route,
  type FakeRoute,
} from './fake-server';
import { createFakeXhr } from './fake-upload';

export const PHONE_STEPS = [
  'first',
  'approval',
  'connected',
  'sending',
  'done',
] as const;

const DAY = 24 * 60 * 60_000;

type PhoneStep = (typeof PHONE_STEPS)[number];

const MB = 1024 * 1024;
const params = readParams();
const stepParam = params.get('step');
const step: PhoneStep =
  PHONE_STEPS.find((candidate) => candidate === stepParam) ?? 'connected';
const macName =
  params.get('long') === '1'
    ? "Lee Sinseong's MacBook Pro 16-inch"
    : "leesinseong's MacBook Pro";
const sessions = new Map<
  string,
  { name: string; size: number; received: number }
>();
const speed = { bytesPerSecond: step === 'done' ? 400 * MB : 2 * MB };

const accessState = (): { state: string; code?: string } => {
  if (step === 'first') {
    return { state: 'none' };
  }
  return step === 'approval'
    ? { state: 'pending', code: '4821' }
    : { state: 'approved' };
};

const outbox =
  step === 'first' || step === 'approval'
    ? []
    : [
        {
          id: 'o1',
          name: 'Quote.pdf',
          size: 2_400_000,
          offeredAt: new Date(
            Date.now() - (step === 'done' ? 30_000 : 2 * DAY),
          ).toISOString(),
        },
      ];

const startUpload = (body: unknown): { json: unknown } => {
  const { name, size } = body as { name: string; size: number };
  const id = `u-${String(sessions.size + 1)}`;
  sessions.set(id, { name, size, received: 0 });
  return { json: { id, offset: 0 } };
};

const acceptChunk = (path: string, body: unknown): { json: unknown } => {
  const session = sessions.get(path.split('/').at(-1) ?? '');
  const { length } = body as { length: number };
  if (!session) {
    return { json: { offset: 0 } };
  }
  session.received += length;
  const saved =
    session.received >= session.size
      ? { name: session.name, size: session.size }
      : undefined;
  return { json: { offset: session.received, ...(saved ? { saved } : {}) } };
};

const routes: FakeRoute[] = [
  route('GET', ROUTES.access, () => ({ json: accessState() })),
  route('POST', ROUTES.access, () => ({
    json: { state: 'pending', code: '4821' },
  })),
  route('GET', ROUTES.hello, () => ({
    json: { macName, deviceName: 'iPhone' },
  })),
  route('GET', ROUTES.outbox, () => ({ json: { items: outbox } })),
  route('GET', ROUTES.uploads, () => ({ json: { items: [] } })),
  route('POST', ROUTES.uploads, (request) => startUpload(request.body)),
  prefixRoute('PATCH', `${ROUTES.uploads}/`, (request) =>
    acceptChunk(request.path, request.body),
  ),
  prefixRoute('DELETE', `${ROUTES.uploads}/`, () => ({ status: 204 })),
  route('GET', ROUTES.receiveFolder, () => ({ json: { name: 'ferry' } })),
  route('POST', ROUTES.text, () => ({ status: 204 })),
  route('GET', ROUTES.clipboard, () => ({ json: { text: '' } })),
];

applyTheme(params);
installEventSource();
installFetch(routes);
Object.assign(window, { XMLHttpRequest: createFakeXhr(routes, speed) });

const pickDemoFiles = (): void => {
  const input = document.querySelector<HTMLInputElement>('#upload-input');
  if (!input) {
    setTimeout(pickDemoFiles, 100);
    return;
  }
  const transfer = new DataTransfer();
  transfer.items.add(
    new File([new Uint8Array(3 * MB)], 'IMG_2041.HEIC', { type: 'image/heic' }),
  );
  transfer.items.add(
    new File([new Uint8Array(24 * MB)], 'Jeju-sunset.mov', {
      type: 'video/quicktime',
    }),
  );
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
};

if (step === 'sending' || step === 'done') {
  setTimeout(pickDemoFiles, 300);
}
