export type GreetingKey =
  | { readonly kind: 'invite'; readonly token: string }
  | { readonly kind: 'device'; readonly deviceId: string };

export interface GreetRequest {
  readonly key: GreetingKey;
  readonly userAgent: string | undefined;
  readonly deviceSecret: string | undefined;
}

export interface NewCredentials {
  readonly remoteKey: string;
  readonly deviceSecret: string;
}

export type Greeting =
  | { readonly accepted: false }
  | {
      readonly accepted: true;
      readonly deviceId: string;
      readonly deviceSecret: string;
      readonly newCredentials: NewCredentials | undefined;
    };

export const REJECTED: Greeting = { accepted: false };
