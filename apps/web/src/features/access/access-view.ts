import type { AccessStateDto } from '@ferry/contract';

import { el } from '../../lib/dom';
import { errorMessage } from '../../lib/errors';

export interface AccessDeps {
  readonly request: () => Promise<AccessStateDto>;
  readonly check: () => Promise<AccessStateDto>;
  readonly onApproved: () => void;
}

type WaitingState = Exclude<AccessStateDto['state'], 'approved'>;

interface Screen {
  readonly title: string;
  readonly hint: string;
  readonly action?: string;
}

interface AccessCard {
  readonly element: HTMLElement;
  readonly action: HTMLButtonElement;
  show(state: AccessStateDto & { state: WaitingState }): void;
  showProblem(text: string): void;
}

const POLL_MS = 2000;

const SCREENS: Record<WaitingState, Screen> = {
  none: {
    title: 'Connect to the Mac',
    hint: 'Scan the QR code on the Mac, or ask the Mac to let this phone in.',
    action: 'Ask to connect',
  },
  pending: {
    title: 'Waiting for the Mac',
    hint: 'Approve this phone on the Mac if it shows the same code.',
  },
  declined: {
    title: 'The Mac declined this phone',
    hint: 'Ask again if that was a mistake.',
    action: 'Ask again',
  },
};

const codeDigits = (code: string): HTMLElement =>
  el(
    'p',
    { className: 'access-code', ariaLabel: `Code ${code}` },
    Array.from(code, (digit) => el('span', { textContent: digit })),
  );

const createAccessCard = (): AccessCard => {
  const title = el('h2', { className: 'access-title' });
  const hint = el('p', { className: 'hint' });
  const code = el('div');
  const problem = el('p', {
    className: 'hint access-problem',
    ariaLive: 'polite',
  });
  const action = el('button', { className: 'button primary', type: 'button' });
  return {
    element: el('section', { className: 'group' }, [
      el('div', { className: 'card access' }, [
        title,
        code,
        hint,
        problem,
        action,
      ]),
    ]),
    action,
    show(state) {
      const screen = SCREENS[state.state];
      title.textContent = screen.title;
      hint.textContent = screen.hint;
      problem.textContent = '';
      code.replaceChildren(
        ...(state.code === undefined ? [] : [codeDigits(state.code)]),
      );
      action.hidden = screen.action === undefined;
      action.textContent = screen.action ?? '';
    },
    showProblem(text) {
      problem.textContent = text;
    },
  };
};

export const mountAccess = (deps: AccessDeps): HTMLElement => {
  const card = createAccessCard();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = (call: () => Promise<AccessStateDto>): void => {
    clearTimeout(timer);
    call()
      .then((state) => {
        if (state.state === 'approved') {
          deps.onApproved();
          return;
        }
        card.show({ ...state, state: state.state });
        if (state.state === 'pending') {
          timer = setTimeout(() => {
            run(deps.check);
          }, POLL_MS);
        }
      })
      .catch((error: unknown) => {
        card.showProblem(errorMessage(error));
      });
  };
  card.action.addEventListener('click', () => {
    run(deps.request);
  });
  run(deps.check);
  return card.element;
};
