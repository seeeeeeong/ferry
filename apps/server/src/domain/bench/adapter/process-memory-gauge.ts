import type { MemoryGauge } from '../port/memory-gauge.js';

const KIBIBYTE = 1024;
const REPORTS_BYTES = 'bun' in process.versions;

export class ProcessMemoryGauge implements MemoryGauge {
  peakRssBytes(): number {
    const { maxRSS } = process.resourceUsage();
    return REPORTS_BYTES ? maxRSS : maxRSS * KIBIBYTE;
  }
}
