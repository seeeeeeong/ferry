import type { DeviceKind } from '@ferry/contract';

import { ANDROID_ICON, LAPTOP_ICON, PHONE_ICON, TABLET_ICON } from './icons';

const KIND_ICONS: Record<DeviceKind, string> = {
  iphone: PHONE_ICON,
  ipad: TABLET_ICON,
  'android-phone': ANDROID_ICON,
  'android-tablet': TABLET_ICON,
  other: LAPTOP_ICON,
};

export const deviceIcon = (kind: DeviceKind): string => KIND_ICONS[kind];
