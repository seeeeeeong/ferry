import { findRoute, type FakeRoute } from './fake-server';

const TICK_MS = 100;

export interface UploadSpeed {
  bytesPerSecond: number;
}

class FakeUpload extends EventTarget {}

const progressOf = (loaded: number, total: number): ProgressEvent =>
  new ProgressEvent('progress', { loaded, total });

const config: { routes: readonly FakeRoute[]; speed: UploadSpeed } = {
  routes: [],
  speed: { bytesPerSecond: 1 },
};

class FakeXhr extends EventTarget {
  readonly upload = new FakeUpload();
  responseType = '';
  response: unknown = null;
  status = 0;
  private method = 'GET';
  private path = '';
  private offset = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  open(method: string, url: string): void {
    this.method = method;
    this.path = new URL(url, location.href).pathname;
  }

  setRequestHeader(name: string, value: string): void {
    if (name.toLowerCase() === 'upload-offset') {
      this.offset = Number(value);
    }
  }

  send(body: Uint8Array): void {
    let sent = 0;
    this.timer = setInterval(() => {
      const step = (config.speed.bytesPerSecond * TICK_MS) / 1000;
      sent = Math.min(body.byteLength, sent + step);
      this.upload.dispatchEvent(progressOf(sent, body.byteLength));
      if (sent >= body.byteLength) {
        clearInterval(this.timer);
        this.finish(body.byteLength);
      }
    }, TICK_MS);
  }

  abort(): void {
    clearInterval(this.timer);
    this.dispatchEvent(new Event('abort'));
  }

  private finish(length: number): void {
    const match = findRoute(config.routes, this.method, this.path);
    const reply = match?.reply({
      method: this.method,
      path: this.path,
      body: { offset: this.offset, length },
    });
    this.status = reply ? (reply.status ?? 200) : 404;
    this.response = reply?.json ?? null;
    this.dispatchEvent(new Event('load'));
  }
}

export const createFakeXhr = (
  routes: readonly FakeRoute[],
  speed: UploadSpeed,
): typeof FakeXhr => {
  config.routes = routes;
  config.speed = speed;
  return FakeXhr;
};
