import { ROUTES, type HostEvent } from '@skiff/contract';

import { fakeQrSvg } from './fake-qr';
import {
  applyTheme,
  FakeEventSource,
  installEventSource,
  installFetch,
  readParams,
  route,
} from './fake-server';
import {
  HOST_STEPS,
  hostScenario,
  receivingUploads,
  type HostStep,
} from './host-scenarios';

const params = readParams();
const stepParam = params.get('step');
const step: HostStep =
  HOST_STEPS.find((candidate) => candidate === stepParam) ?? 'connected';
const state = hostScenario({
  step,
  extraDevices: Number(params.get('extra') ?? 0),
  longNames: params.get('long') === '1',
  duplicate: params.get('dup') === '1',
});

const tell = (message: unknown): void => {
  window.parent.postMessage({ source: 'skiff-host', message }, location.origin);
};

if (params.get('shell') === 'mac') {
  Object.assign(window, {
    webkit: { messageHandlers: { skiff: { postMessage: tell } } },
  });
}

applyTheme(params);
installEventSource();
installFetch([
  route('POST', ROUTES.hostSession, () => ({ status: 204 })),
  route('GET', ROUTES.hostState, () => ({ json: state })),
  route('POST', ROUTES.hostCommands, (request) => {
    tell({ type: 'command', command: request.body });
    return { status: 204 };
  }),
  route('POST', ROUTES.hostStaging, () => ({ status: 204 })),
  route('GET', ROUTES.hostQr, () => ({
    text: fakeQrSvg(),
    type: 'image/svg+xml',
  })),
]);

const emit = (event: HostEvent): void => {
  FakeEventSource.broadcast(event);
};

if (step === 'receiving') {
  let progress = 0.26;
  setInterval(() => {
    progress = progress >= 0.95 ? 0.26 : progress + 0.012;
    for (const upload of receivingUploads(progress)) {
      emit({ type: 'upload-progress', ...upload });
    }
  }, 250);
}

const qrData = `data:image/svg+xml;base64,${btoa(fakeQrSvg())}`;
new MutationObserver(() => {
  for (const image of document.querySelectorAll<HTMLImageElement>(
    '.qr img, img.qr',
  )) {
    if (image.getAttribute('src')?.startsWith(ROUTES.hostQr)) {
      image.src = qrData;
    }
  }
}).observe(document.documentElement, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ['src'],
});
