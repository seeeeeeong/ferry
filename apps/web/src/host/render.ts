import { formatBytes, type HostState } from '@ferry/contract';

import {
  activityList,
  activityTable,
} from '../features/activity/activity-view';
import { deviceList } from '../features/devices/device-list';
import { deviceRow, type DeviceActions } from '../features/devices/device-row';
import type { DeviceView } from '../features/devices/device-status';
import { approvalCard } from '../features/slot/approval-card';
import { doneCard } from '../features/slot/done-card';
import { moreRow, problemCard } from '../features/slot/problem-card';
import { receivingCard } from '../features/slot/receiving-card';
import { connectCard, waitingBlock } from '../features/waiting/waiting-block';
import { el } from '../lib/dom';
import { remainingTime } from '../lib/duration';
import {
  activityEntries,
  deviceName,
  latestBatch,
  type ReceivingGroup,
  type SlotItem,
} from '../lib/host-view';
import { activityRows, type ActivityHandlers } from './activity-rows';
import type { HostPage } from './page';

export interface ViewModel {
  readonly state: HostState;
  readonly wide: boolean;
  readonly waiting: boolean;
  readonly slot: readonly SlotItem[];
  readonly connectOpen: boolean;
  readonly devices: readonly DeviceView[];
  readonly dismissedAt: string | undefined;
  readonly hint: string;
  readonly speedOf: (group: ReceivingGroup) => number;
}

export interface ViewActions extends DeviceActions, ActivityHandlers {
  readonly approve: (id: string) => void;
  readonly decline: (id: string) => void;
  readonly dismissBatch: (at: string) => void;
  readonly closeConnect: () => void;
  readonly promote: () => void;
}

const POPOVER_ROWS = { rest: 5, busy: 2, crowded: 1 };

const receivingLabels = (model: ViewModel, group: ReceivingGroup) => {
  const speed = model.speedOf(group);
  return {
    from: deviceName(model.state, group.deviceId),
    speed: speed > 0 ? `${formatBytes(speed)}/s` : '',
    remaining:
      speed > 0
        ? `About ${remainingTime(group.totalBytes - group.receivedBytes, speed)} left`
        : '',
  };
};

const slotCard = (
  model: ViewModel,
  item: SlotItem,
  actions: ViewActions,
): HTMLElement => {
  switch (item.kind) {
    case 'problem': {
      return problemCard(item.message);
    }
    case 'approval': {
      return approvalCard(item.device, {
        onApprove: actions.approve,
        onDecline: actions.decline,
      });
    }
    case 'receiving': {
      return receivingCard(item.group, receivingLabels(model, item.group));
    }
    case 'done': {
      return doneCard(item.batch, {
        from: deviceName(model.state, item.batch.deviceId),
        onReveal: actions.reveal,
        onDismiss: () => {
          actions.dismissBatch(item.batch.at);
        },
      });
    }
  }
};

const summaryOf = (model: ViewModel, item: SlotItem): string => {
  switch (item.kind) {
    case 'approval': {
      return `${item.device.name} wants to connect`;
    }
    case 'receiving': {
      return `Receiving from ${deviceName(model.state, item.group.deviceId)}`;
    }
    case 'done': {
      return `Received from ${deviceName(model.state, item.batch.deviceId)}`;
    }
    case 'problem': {
      return item.message;
    }
  }
};

const slotKey = (model: ViewModel): string =>
  model.connectOpen && !model.waiting ? 'connect' : (model.slot[0]?.key ?? '');

const slotNodes = (model: ViewModel, actions: ViewActions): Node[] => {
  if (model.connectOpen && !model.waiting) {
    return [connectCard(model.state, actions.closeConnect)];
  }
  const [first, second, ...rest] = model.slot;
  if (!first) {
    return [];
  }
  const more = second
    ? [moreRow(rest.length + 1, summaryOf(model, second), actions.promote)]
    : [];
  return [slotCard(model, first, actions), ...more];
};

const rowLimit = (model: ViewModel): number => {
  if (model.slot.length > 1 || model.slot[0]?.kind === 'done') {
    return POPOVER_ROWS.crowded;
  }
  return model.slot.length === 1 ? POPOVER_ROWS.busy : POPOVER_ROWS.rest;
};

const activityNode = (
  model: ViewModel,
  actions: ViewActions,
): Node | undefined => {
  const hide = latestBatch(model.state, model.dismissedAt);
  const entries = activityEntries(model.state, { hide, live: model.wide });
  const rows = activityRows(model.state, entries, actions);
  return model.wide
    ? activityTable(rows)
    : activityList(rows.slice(0, rowLimit(model)));
};

const placeBody = (
  page: HostPage,
  model: ViewModel,
  actions: ViewActions,
): void => {
  if (model.waiting) {
    page.devices.replaceChildren(waitingBlock(model.state));
    page.activity.replaceChildren();
    return;
  }
  page.devices.replaceChildren(
    ...(model.wide ? [] : [deviceRow(model.devices, actions)]),
  );
  const activity = activityNode(model, actions);
  page.activity.replaceChildren(...(activity ? [activity] : []));
};

const placeSide = (
  page: HostPage,
  model: ViewModel,
  actions: ViewActions,
): void => {
  if (!model.wide) {
    page.side.replaceChildren();
    page.devices.before(page.hint);
    return;
  }
  page.side.replaceChildren(
    el('h2', { className: 'sec-t', textContent: 'Devices' }),
    page.hint,
    ...deviceList(model.waiting ? [] : model.devices, actions),
  );
};

export const renderPage = (
  page: HostPage,
  model: ViewModel,
  actions: ViewActions,
): void => {
  const { root, chooseButton, connectButton, hint, folderPath } = page;
  root.dataset.layout = model.wide ? 'wide' : 'popover';
  root.classList.toggle('is-waiting', model.waiting);
  chooseButton.hidden = model.waiting;
  connectButton.hidden = model.waiting;
  connectButton.setAttribute('aria-expanded', String(model.connectOpen));
  const { slot } = page;
  const key = slotKey(model);
  const fresh = slot.dataset.key !== key;
  slot.dataset.key = key;
  slot.replaceChildren(...slotNodes(model, actions));
  slot.classList.toggle('fresh', fresh);
  hint.textContent = model.hint;
  hint.hidden = model.hint === '';
  placeSide(page, model, actions);
  placeBody(page, model, actions);
  folderPath.textContent = model.state.receiveDirectory ?? '';
};
