export interface Invite {
  readonly token: string;
  readonly expiresAt: Date;
}

export type DeviceKind =
  'iphone' | 'ipad' | 'android-phone' | 'android-tablet' | 'other';

export interface Device {
  readonly id: string;
  readonly secretHash: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly createdAt: Date;
  readonly lastSeenAt: Date;
}

export interface DeviceView {
  readonly id: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly online: boolean;
  readonly lastSeenAt: Date;
}

export interface DeviceCredentials {
  readonly device: Device;
  readonly secret: string;
}

export interface JoinRequest {
  readonly token: string;
  readonly userAgent: string | undefined;
}
