#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const RUN_GAP_MS = 400;

const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const rowsOf = (path) =>
  readFileSync(path, 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(','))
    .map(([recordedAt, direction, kind, bytes, elapsedMs, , peakRssMb]) => ({
      file: basename(path, '.csv'),
      direction,
      kind,
      bytes: Number(bytes),
      end: Date.parse(recordedAt),
      elapsedMs: Number(elapsedMs),
      peakRssMb: Number(peakRssMb),
    }));

const groupRuns = (rows) => {
  const runs = [];
  for (const row of rows.toSorted((a, b) => a.end - b.end)) {
    const start = row.end - row.elapsedMs;
    const last = runs.at(-1);
    if (row.kind === 'probe' && last && start - last.end <= RUN_GAP_MS) {
      last.end = Math.max(last.end, row.end);
      last.start = Math.min(last.start, start);
      last.bytes += row.bytes;
      last.peakRssMb = Math.max(last.peakRssMb, row.peakRssMb);
    } else {
      runs.push({ ...row, start });
    }
  }
  return runs;
};

const megabits = (run) => (run.bytes * 8) / (run.end - run.start) / 1000;

const groups = new Map();
for (const path of process.argv.slice(2)) {
  const rows = rowsOf(path);
  for (const direction of ['phone-to-mac', 'mac-to-phone']) {
    for (const kind of ['probe', 'file']) {
      const runs = groupRuns(
        rows.filter((row) => row.direction === direction && row.kind === kind),
      );
      if (runs.length > 0) {
        groups.set(`${basename(path, '.csv')} | ${direction} | ${kind}`, runs);
      }
    }
  }
}

console.log('| Run | Direction | Kind | Runs | Median Mbps | Peak RSS MB |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const [key, runs] of groups) {
  const peak = Math.max(...runs.map((run) => run.peakRssMb));
  console.log(
    `| ${key} | ${runs.length} | ${median(runs.map(megabits)).toFixed(0)} | ${peak.toFixed(0)} |`,
  );
}
