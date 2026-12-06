import { formatBytes, type HostState } from '@ferry/contract';

import { batchCard } from '../features/activity/batch-card';
import { outboxList } from '../features/activity/outbox-list';
import { receivingCard } from '../features/activity/receiving-card';
import { recentList } from '../features/activity/recent-list';
import { approvalCard } from '../features/approval/approval-card';
import { scanBlock } from '../features/invite/invite-view';
import { el } from '../lib/dom';
import { remainingTime } from '../lib/duration';
import {
  deviceName,
  latestBatch,
  pendingDevices,
  receivingGroups,
  type ReceivingGroup,
} from '../lib/host-view';
import type { RadarMode } from '../lib/radar-layout';

export interface BodyModel {
  readonly state: HostState;
  readonly mode: RadarMode;
  readonly dismissedAt: string | undefined;
  readonly picking: boolean;
  readonly speedOf: (group: ReceivingGroup) => number;
}

export interface BodyActions {
  readonly approve: (id: string) => void;
  readonly decline: (id: string) => void;
  readonly reveal: (name: string) => void;
  readonly dismissBatch: (at: string) => void;
  readonly withdraw: (id: string) => void;
  readonly chooseFiles: () => void;
}

const receiving = (model: BodyModel): HTMLElement[] =>
  receivingGroups(model.state).map((group) => {
    const speed = model.speedOf(group);
    return receivingCard(group, {
      from: deviceName(model.state, group.deviceId),
      speed: speed > 0 ? `${formatBytes(speed)}/s` : 'Starting',
      remaining:
        speed > 0
          ? `About ${remainingTime(group.totalBytes - group.receivedBytes, speed)} left`
          : '',
    });
  });

const hint = (model: BodyModel, actions: BodyActions): HTMLElement => {
  if (model.mode === 'scan') {
    return scanBlock(model.state);
  }
  const choose = el('button', {
    className: 'btn primary',
    type: 'button',
    textContent: 'Choose files',
  });
  choose.addEventListener('click', actions.chooseFiles);
  return el('section', { className: 'blk center' }, [
    el('p', {
      className: 'title',
      textContent: model.picking
        ? 'Choose a device to send to'
        : 'Drop files on a device to send them',
    }),
    choose,
  ]);
};

const batch = (model: BodyModel, actions: BodyActions): HTMLElement[] => {
  const found = latestBatch(model.state, model.dismissedAt);
  return found
    ? [
        batchCard(found, {
          from: deviceName(model.state, found.deviceId),
          onReveal: actions.reveal,
          onClose: () => {
            actions.dismissBatch(found.at);
          },
        }),
      ]
    : [];
};

export const renderBody = (model: BodyModel, actions: BodyActions): Node[] => {
  const nameOf = (id: string | undefined): string =>
    deviceName(model.state, id);
  const sections = [
    approvalCard(pendingDevices(model.state), {
      onApprove: actions.approve,
      onDecline: actions.decline,
    }),
    ...receiving(model),
    ...batch(model, actions),
    outboxList(model.state.outbox, { nameOf, onWithdraw: actions.withdraw }),
    hint(model, actions),
    recentList(model.state.recent, nameOf),
  ];
  return sections.filter((section) => section !== undefined);
};
