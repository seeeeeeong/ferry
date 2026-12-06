import type { DeviceDto } from '@ferry/contract';

export interface DeviceView {
  readonly device: DeviceDto;
  readonly label: string;
  readonly title: string;
  readonly progress: number | undefined;
  readonly hot: boolean;
}
