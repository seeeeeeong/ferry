import './playground.css';

const FLOW = [
  { label: 'Waiting', host: 'waiting', phone: 'first' },
  { label: 'Connected', host: 'connected', phone: 'connected' },
  { label: 'Approval', host: 'approval', phone: 'approval' },
  { label: 'Transfer', host: 'receiving', phone: 'sending' },
  { label: 'Done', host: 'done', phone: 'done' },
] as const;

const MIN_WEB = 220;
const MAX_WEB = 560;
const BROWSER_WIDTH = 1280;

interface Settings {
  step: number;
  theme: string;
  long: boolean;
  extra: number;
  dup: boolean;
}

const settings: Settings = {
  step: 1,
  theme: 'system',
  long: false,
  extra: 0,
  dup: false,
};

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
};

const query = (extra: Record<string, string>): string => {
  const params = new URLSearchParams({
    ...extra,
    long: settings.long ? '1' : '0',
    extra: String(settings.extra),
    dup: settings.dup ? '1' : '0',
    ...(settings.theme === 'system' ? {} : { theme: settings.theme }),
  });
  return params.toString();
};

const popoverFrame = element('iframe', 'popover-frame');
const browserFrame = element('iframe', 'browser-frame');
const phoneFrame = element('iframe', 'phone-frame');

const load = (): void => {
  const step = FLOW[settings.step] ?? FLOW[1];
  popoverFrame.src = `/playground/host.html?${query({ step: step.host, shell: 'mac' })}`;
  browserFrame.src = `/playground/host.html?${query({ step: step.host, shell: 'browser' })}`;
  phoneFrame.src = `/playground/phone.html?${query({ step: step.phone })}`;
  document.documentElement.dataset.theme = settings.theme;
  for (const [index, button] of [
    ...document.querySelectorAll<HTMLButtonElement>('.step'),
  ].entries()) {
    button.setAttribute('aria-pressed', String(index === settings.step));
  }
};

const choice = (
  label: string,
  values: readonly string[],
  apply: (value: string) => void,
) => {
  const select = element('select', 'choice');
  select.ariaLabel = label;
  for (const value of values) {
    select.append(new Option(value, value));
  }
  select.addEventListener('change', () => {
    apply(select.value);
    load();
  });
  return element('label', 'control', [label, select]);
};

const stepButtons = (): HTMLElement =>
  element(
    'div',
    'steps',
    FLOW.map((step, index) => {
      const button = element('button', 'step', [
        `${String(index + 1)} ${step.label}`,
      ]);
      button.type = 'button';
      button.addEventListener('click', () => {
        settings.step = index;
        load();
      });
      return button;
    }),
  );

const toolbar = (): HTMLElement =>
  element('header', 'toolbar', [
    element('strong', 'title', ['skiff playground']),
    stepButtons(),
    choice('Names', ['short', 'long'], (value) => {
      settings.long = value === 'long';
    }),
    choice('More devices', ['0', '3'], (value) => {
      settings.extra = Number(value);
    }),
    choice('Same phone twice', ['no', 'yes'], (value) => {
      settings.dup = value === 'yes';
    }),
  ]);

const popover = (): HTMLElement =>
  element('section', 'surface', [
    element('h2', 'surface-title', ['Menu bar popover']),
    element('div', 'menubar', ['skiff', element('span', 'clock', ['9:41'])]),
    element('div', 'popover', [
      popoverFrame,
      element('div', 'native-footer', [
        element('span', '', ['Open Folder ⌘O']),
        element('span', 'grow', []),
        element('span', '', ['Settings ⌘,']),
        element('span', '', ['Quit ⌘Q']),
      ]),
    ]),
  ]);

const phone = (): HTMLElement =>
  element('section', 'surface', [
    element('h2', 'surface-title', ['Phone']),
    element('div', 'bezel', [phoneFrame]),
  ]);

const browser = (): HTMLElement => {
  const viewport = element('div', 'browser-viewport', [browserFrame]);
  new ResizeObserver(() => {
    const scale = Math.min(1, viewport.clientWidth / BROWSER_WIDTH);
    browserFrame.style.transform = `scale(${String(scale)})`;
    viewport.style.height = `${String(820 * scale)}px`;
  }).observe(viewport);
  return element('section', 'surface wide', [
    element('h2', 'surface-title', ['Browser tab']),
    element('div', 'window', [
      element('div', 'window-bar', ['localhost/host.html']),
      viewport,
    ]),
  ]);
};

interface HostMessage {
  readonly source?: string;
  readonly message?: { readonly type?: string; readonly height?: number };
}

window.addEventListener('message', (event: MessageEvent<HostMessage>) => {
  if (event.origin !== location.origin) {
    return;
  }
  const { source, message } = event.data;
  const fromPopover = event.source === popoverFrame.contentWindow;
  if (source === 'skiff-host' && message?.type === 'resize' && fromPopover) {
    const height = Math.min(Math.max(message.height ?? 0, MIN_WEB), MAX_WEB);
    popoverFrame.style.height = `${String(height)}px`;
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    settings.step = Math.max(
      0,
      Math.min(
        FLOW.length - 1,
        settings.step + (event.key === 'ArrowRight' ? 1 : -1),
      ),
    );
    load();
  }
});

document.body.append(
  toolbar(),
  element('main', 'stage', [popover(), phone(), browser()]),
);
load();
