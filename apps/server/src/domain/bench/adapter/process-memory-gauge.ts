import type { MemoryGauge } from '../port/memory-gauge.js';

const KIBIBYTE = 1024;

export class ProcessMemoryGauge implements MemoryGauge {
  peakRssBytes(): number {
    return process.resourceUsage().maxRSS * KIBIBYTE;
  }
}
