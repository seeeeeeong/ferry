export const LOCAL_HOST_LABEL = 'skiff';
export const LOCAL_HOST_NAME = `${LOCAL_HOST_LABEL}.local`;

const HTTP_PORT = 80;

export interface NameRecord {
  readonly address: string;
  readonly port: number;
}

export const localAuthority = (port: number): string =>
  port === HTTP_PORT ? LOCAL_HOST_NAME : `${LOCAL_HOST_NAME}:${port}`;
