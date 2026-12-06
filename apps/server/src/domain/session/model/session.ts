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

export type DeviceState = 'online' | 'offline' | 'pending';

export interface DeviceView {
  readonly id: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly state: DeviceState;
  readonly lastSeenAt: Date;
  readonly code?: string;
}

export interface AccessRequest {
  readonly id: string;
  readonly secretHash: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly code: string;
  readonly createdAt: Date;
  readonly declined: boolean;
}

export type AccessState = 'approved' | 'pending' | 'declined' | 'none';

export interface AccessStatus {
  readonly state: AccessState;
  readonly code?: string;
}

export interface Handoff {
  readonly token: string;
  readonly deviceId: string;
  readonly expiresAt: Date;
}

export interface DeviceCredentials {
  readonly device: Device;
  readonly secret: string;
}

export interface JoinRequest {
  readonly token: string;
  readonly userAgent: string | undefined;
}
