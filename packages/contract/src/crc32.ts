const POLYNOMIAL = 0xed_b8_83_20;
const BYTE_VALUES = 256;
const BITS_PER_BYTE = 8;
const LOW_BYTE = 0xff;
const ALL_ONES = 0xff_ff_ff_ff;

const TABLE = Uint32Array.from({ length: BYTE_VALUES }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < BITS_PER_BYTE; bit++) {
    value = value & 1 ? POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

export const crc32 = (bytes: Uint8Array, previous = 0): number => {
  let crc = (previous ^ ALL_ONES) >>> 0;
  for (const byte of bytes) {
    crc = (TABLE[(crc ^ byte) & LOW_BYTE] ?? 0) ^ (crc >>> BITS_PER_BYTE);
  }
  return (crc ^ ALL_ONES) >>> 0;
};

const HEX_DIGITS = 8;

export const formatChecksum = (value: number): string =>
  value.toString(16).padStart(HEX_DIGITS, '0');

export const parseChecksum = (text: string | undefined): number | undefined =>
  text !== undefined && /^[\da-f]{8}$/i.test(text)
    ? Number.parseInt(text, 16)
    : undefined;
