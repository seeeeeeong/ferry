export interface Invite {
  readonly token: string;
  readonly expiresAt: Date;
}

export interface DeviceGrant {
  readonly id: string;
  readonly issuedAt: Date;
}

export interface AccessRequest {
  readonly grantId: string | undefined;
  readonly fromLoopback: boolean;
}
