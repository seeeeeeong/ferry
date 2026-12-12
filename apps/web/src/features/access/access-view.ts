import type { AccessStateDto } from '@skiff/contract';

import { createMacHero, type MacHero } from '../../components/mac-hero';
import { el } from '../../lib/dom';
import { errorMessage } from '../../lib/errors';

export interface AccessDeps {
  readonly request: () => Promise<AccessStateDto>;
  readonly check: () => Promise<AccessStateDto>;
  readonly onApproved: () => void;
  readonly onState: (state: AccessStateDto['state']) => void;
}

const POLL_MS = 2000;

const digits = (code: string): HTMLElement =>
  el(
    'p',
    {
      className: 'access-code num',
      ariaLabel: `Code ${code.replaceAll(/(\d)(?=\d)/g, '$1 ')}`,
    },
    Array.from(code, (digit) => el('span', { textContent: digit })),
  );

const action = (label: string, className: string, run: () => void) => {
  const button = el('button', {
    className,
    type: 'button',
    textContent: label,
  });
  button.addEventListener('click', run);
  return button;
};

const note = (text: string): HTMLElement =>
  el('p', { className: 'access-note', textContent: text });

class AccessScreen {
  private readonly hero: MacHero = createMacHero();
  private readonly problem = el('p', {
    className: 'access-problem',
    ariaLive: 'polite',
  });
  private timer: ReturnType<typeof setTimeout> | undefined;
  readonly element = el('div', { className: 'access' }, [
    this.hero.element,
    this.problem,
  ]);

  constructor(private readonly deps: AccessDeps) {}

  start(): void {
    this.run(this.deps.check);
  }

  private run(call: () => Promise<AccessStateDto>): void {
    clearTimeout(this.timer);
    call()
      .then((state) => {
        this.show(state);
      })
      .catch((error: unknown) => {
        this.problem.textContent = errorMessage(error);
      });
  }

  private show(state: AccessStateDto): void {
    this.problem.textContent = '';
    this.deps.onState(state.state);
    if (state.state === 'approved') {
      this.deps.onApproved();
      return;
    }
    if (state.state === 'pending') {
      this.showPending(state.code ?? '');
      this.timer = setTimeout(() => {
        this.run(this.deps.check);
      }, POLL_MS);
      return;
    }
    this.showAsk(state.state === 'declined');
  }

  private showAsk(declined: boolean): void {
    const ask = () => {
      this.run(this.deps.request);
    };
    this.hero.extra.replaceChildren(
      action(declined ? 'Ask again' : 'Ask to connect', 'button primary', ask),
      note('Files go over this Wi-Fi only.'),
    );
    this.hero.show({
      state: 'idle',
      title: declined ? 'The Mac declined this phone' : 'Connect to this Mac',
      notes: [
        declined
          ? 'Ask again if that was a mistake.'
          : "The Mac shows a code to confirm it's you.",
      ],
    });
  }

  private showPending(code: string): void {
    const cancel = () => {
      clearTimeout(this.timer);
      this.deps.onState('none');
      this.showAsk(false);
    };
    this.hero.extra.replaceChildren(
      digits(code),
      note('Check that the Mac shows the same code.'),
      action('Cancel', 'button secondary', cancel),
      note("Codes don't match? Cancel, then scan the QR code again."),
    );
    this.hero.show({
      state: 'pending',
      title: 'Waiting for the Mac to approve',
      notes: [],
    });
  }
}

export const mountAccess = (deps: AccessDeps): HTMLElement => {
  const screen = new AccessScreen(deps);
  screen.start();
  return screen.element;
};
