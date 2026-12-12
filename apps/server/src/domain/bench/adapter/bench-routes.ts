import { Readable } from 'node:stream';

import { BENCH_SIZE_PARAM, ROUTES, type BenchResultDto } from '@skiff/contract';
import type { FastifyInstance, FastifyRequest } from 'fastify';

import { probeSize } from '../model/probe-size.js';
import type { RecordMeasurement } from '../usecase/record-measurement.js';

const OCTET_STREAM = 'application/octet-stream';
const ZEROS = Buffer.alloc(1024 * 1024);

const drain = async (
  payload: AsyncIterable<Uint8Array>,
): Promise<BenchResultDto> => {
  let bytes = 0;
  let startedAt: number | undefined;
  for await (const chunk of payload) {
    startedAt ??= performance.now();
    bytes += chunk.byteLength;
  }
  const elapsedMs = startedAt === undefined ? 0 : performance.now() - startedAt;
  return { bytes, elapsedMs };
};

function* zeros(total: number): Iterable<Buffer> {
  for (let left = total; left > 0; left -= ZEROS.byteLength) {
    yield left >= ZEROS.byteLength ? ZEROS : ZEROS.subarray(0, left);
  }
}

const clientOf = (request: FastifyRequest): string =>
  request.headers['user-agent'] ?? '';

const requestedSize = (request: FastifyRequest): number =>
  probeSize((request.query as Record<string, unknown>)[BENCH_SIZE_PARAM]);

const registerSink = (
  scope: FastifyInstance,
  record: RecordMeasurement,
): void => {
  scope.addContentTypeParser(OCTET_STREAM, (_request, payload, done) => {
    drain(payload).then((result) => {
      done(null, result);
    }, done);
  });
  scope.post<{ Body: BenchResultDto }>(
    ROUTES.benchSink,
    async (request): Promise<BenchResultDto> => {
      await record.execute({
        direction: 'phone-to-mac',
        kind: 'probe',
        ...request.body,
        label: clientOf(request),
      });
      return request.body;
    },
  );
};

const registerSource = (
  scope: FastifyInstance,
  record: RecordMeasurement,
): void => {
  scope.get(ROUTES.benchSource, (request, reply) => {
    const bytes = requestedSize(request);
    const startedAt = performance.now();
    reply.raw.once('finish', () => {
      void record.execute({
        direction: 'mac-to-phone',
        kind: 'probe',
        bytes,
        elapsedMs: performance.now() - startedAt,
        label: clientOf(request),
      });
    });
    return reply
      .header('content-length', bytes)
      .header('cache-control', 'no-store')
      .type(OCTET_STREAM)
      .send(Readable.from(zeros(bytes)));
  });
};

export const registerBenchRoutes = (
  app: FastifyInstance,
  record: RecordMeasurement,
): void => {
  void app.register((scope, _options, ready) => {
    registerSink(scope, record);
    registerSource(scope, record);
    ready();
  });
};
