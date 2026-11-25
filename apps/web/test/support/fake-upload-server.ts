import {
  crc32,
  formatChecksum,
  ROUTES,
  UPLOAD_CHECKSUM_HEADER,
  UPLOAD_OFFSET_HEADER,
} from '@ferry/contract';

export interface ChunkRequest {
  readonly offset: number;
  readonly checksum: string;
  readonly bytes: Uint8Array;
}

export type Reply =
  { readonly status: number; readonly body: unknown } | 'drop';

export type Decide = (
  request: ChunkRequest,
  attempt: number,
) => Reply | undefined;

export interface FakeServerOptions {
  readonly startOffset?: number;
  readonly decide?: Decide;
  readonly hold?: boolean;
}

type Listener = (event: { loaded: number }) => void;

export interface HeldChunk {
  readonly request: ChunkRequest;
  progress(loaded: number): void;
  reply(): void;
}

interface Exchange {
  readonly request: ChunkRequest;
  readonly emit: (type: string, loaded: number) => void;
  readonly finish: (reply: { status: number; body: unknown }) => void;
}

const UPLOAD_ID = 'upload-1';

export class FakeUploadServer {
  readonly attempts: ChunkRequest[] = [];
  readonly starts: unknown[] = [];
  readonly deletes: string[] = [];
  maxInFlight = 0;
  private readonly received: Uint8Array;
  private readonly accepted = new Set<number>();
  private acceptedBytes = 0;
  private inFlight = 0;
  private readonly held: HeldChunk[] = [];
  private readonly waiting: ((chunk: HeldChunk) => void)[] = [];

  constructor(
    private readonly file: { readonly name: string; readonly size: number },
    private readonly options: FakeServerOptions = {},
  ) {
    this.received = new Uint8Array(file.size);
    this.acceptedBytes = options.startOffset ?? 0;
  }

  bytesFrom(offset: number): Uint8Array {
    return this.received.slice(offset);
  }

  nextHeld(): Promise<HeldChunk> {
    const ready = this.held.shift();
    return ready
      ? Promise.resolve(ready)
      : new Promise((resolve) => {
          this.waiting.push(resolve);
        });
  }

  readonly fetch = (input: string, init?: RequestInit): Promise<Response> => {
    if (
      input === ROUTES.uploads &&
      init?.method === 'POST' &&
      typeof init.body === 'string'
    ) {
      this.starts.push(JSON.parse(init.body));
      return Promise.resolve(
        Response.json({ id: UPLOAD_ID, offset: this.options.startOffset ?? 0 }),
      );
    }
    if (init?.method === 'DELETE') {
      this.deletes.push(input);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return Promise.resolve(new Response(null, { status: 404 }));
  };

  xhrClass(): typeof XMLHttpRequest {
    const receive = (exchange: Exchange): void => {
      this.receive(exchange);
    };
    return class {
      status = 0;
      response: unknown = null;
      responseType = '';
      readonly upload = { addEventListener: this.on('progress') };
      private readonly headers = new Map<string, string>();
      private readonly listeners = new Map<string, Listener[]>();

      open(): void {
        return undefined;
      }

      setRequestHeader(name: string, value: string): void {
        this.headers.set(name, value);
      }

      addEventListener(type: string, listener: Listener): void {
        this.on(type)(type, listener);
      }

      send(body: Uint8Array): void {
        receive({
          request: {
            offset: Number(this.headers.get(UPLOAD_OFFSET_HEADER)),
            checksum: this.headers.get(UPLOAD_CHECKSUM_HEADER) ?? '',
            bytes: body,
          },
          emit: (type, loaded) => {
            for (const listener of this.listeners.get(type) ?? []) {
              listener({ loaded });
            }
          },
          finish: (reply) => {
            this.status = reply.status;
            this.response = reply.body;
          },
        });
      }

      abort(): void {
        for (const listener of this.listeners.get('abort') ?? []) {
          listener({ loaded: 0 });
        }
      }

      private on(key: string) {
        return (_type: string, listener: Listener): void => {
          this.listeners.set(key, [
            ...(this.listeners.get(key) ?? []),
            listener,
          ]);
        };
      }
    } as unknown as typeof XMLHttpRequest;
  }

  private receive(exchange: Exchange): void {
    const { request, emit, finish } = exchange;
    const attempt = this.attempts.filter(
      (a) => a.offset === request.offset,
    ).length;
    this.attempts.push(request);
    this.inFlight += 1;
    this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
    const held: HeldChunk = {
      request,
      progress: (loaded) => {
        emit('progress', loaded);
      },
      reply: () => {
        this.inFlight -= 1;
        const reply =
          this.options.decide?.(request, attempt) ?? this.answer(request);
        if (reply === 'drop') {
          emit('error', 0);
          return;
        }
        finish(reply);
        emit('load', 0);
      },
    };
    if (this.options.hold) {
      const waiter = this.waiting.shift();
      if (waiter) {
        waiter(held);
      } else {
        this.held.push(held);
      }
      return;
    }
    queueMicrotask(() => {
      held.progress(request.bytes.byteLength);
      held.reply();
    });
  }

  private answer(request: ChunkRequest): { status: number; body: unknown } {
    if (formatChecksum(crc32(request.bytes)) !== request.checksum) {
      return {
        status: 422,
        body: { message: 'Checksum mismatch.', offset: 0 },
      };
    }
    this.received.set(request.bytes, request.offset);
    if (!this.accepted.has(request.offset)) {
      this.accepted.add(request.offset);
      this.acceptedBytes += request.bytes.byteLength;
    }
    const done = this.acceptedBytes >= this.file.size;
    return {
      status: 200,
      body: {
        offset: this.acceptedBytes,
        ...(done
          ? { saved: { name: this.file.name, size: this.file.size } }
          : {}),
      },
    };
  }
}
