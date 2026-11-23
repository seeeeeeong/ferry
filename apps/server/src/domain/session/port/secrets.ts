export interface Secrets {
  generate(): string;
  matches(expected: string, actual: string): boolean;
}
