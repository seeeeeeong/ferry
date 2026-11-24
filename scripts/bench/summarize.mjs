#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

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
    .map(([, direction, kind, bytes, , mbps, peakRssMb]) => ({
      run: basename(path, '.csv'),
      direction,
      kind,
      bytes: Number(bytes),
      mbps: Number(mbps),
      peakRssMb: Number(peakRssMb),
    }));

const groups = new Map();
for (const row of process.argv.slice(2).flatMap(rowsOf)) {
  const key = `${row.run} | ${row.direction} | ${row.kind}`;
  groups.set(key, [...(groups.get(key) ?? []), row]);
}

console.log('| Run | Direction | Kind | Samples | Median Mbps | Peak RSS MB |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const [key, rows] of groups) {
  const peak = Math.max(...rows.map((row) => row.peakRssMb));
  console.log(
    `| ${key} | ${rows.length} | ${median(rows.map((row) => row.mbps)).toFixed(0)} | ${peak.toFixed(0)} |`,
  );
}
