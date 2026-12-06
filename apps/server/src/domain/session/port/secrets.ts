export interface Secrets {
  generate(): string;
  newId(): string;
  digest(secret: string): string;
  matches(expected: string, actual: string): boolean;
  confirmationCode(): string;
}
