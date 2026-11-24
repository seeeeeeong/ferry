const POLYNOMIAL = 0xed_b8_83_20;
const BYTE_VALUES = 256;
const BITS_PER_BYTE = 8;
const LOW_BYTE = 0xff;
const ALL_ONES = 0xff_ff_ff_ff;
const SLICES = 8;

const baseEntry = (index: number): number => {
  let value = index;
  for (let bit = 0; bit < BITS_PER_BYTE; bit++) {
    value = value & 1 ? POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
};

const buildTable = (): Uint32Array => {
  const table = new Uint32Array(BYTE_VALUES * SLICES);
  for (let index = 0; index < BYTE_VALUES; index++) {
    table[index] = baseEntry(index);
  }
  for (let index = 0; index < BYTE_VALUES; index++) {
    let value = table[index] ?? 0;
    for (let slice = 1; slice < SLICES; slice++) {
      value = (table[value & LOW_BYTE] ?? 0) ^ (value >>> BITS_PER_BYTE);
      table[slice * BYTE_VALUES + index] = value;
    }
  }
  return table;
};

const TABLE = buildTable();

const at = (table: Uint32Array, index: number): number => table[index] ?? 0;

const byteAt = (bytes: Uint8Array, index: number): number => bytes[index] ?? 0;

const crcBlock = (bytes: Uint8Array, start: number, crc: number): number => {
  const low =
    (crc ^
      (byteAt(bytes, start) |
        (byteAt(bytes, start + 1) << 8) |
        (byteAt(bytes, start + 2) << 16) |
        (byteAt(bytes, start + 3) << 24))) >>>
    0;
  return (
    at(TABLE, 7 * BYTE_VALUES + (low & LOW_BYTE)) ^
    at(TABLE, 6 * BYTE_VALUES + ((low >>> 8) & LOW_BYTE)) ^
    at(TABLE, 5 * BYTE_VALUES + ((low >>> 16) & LOW_BYTE)) ^
    at(TABLE, 4 * BYTE_VALUES + (low >>> 24)) ^
    at(TABLE, 3 * BYTE_VALUES + byteAt(bytes, start + 4)) ^
    at(TABLE, 2 * BYTE_VALUES + byteAt(bytes, start + 5)) ^
    at(TABLE, BYTE_VALUES + byteAt(bytes, start + 6)) ^
    at(TABLE, bytes[start + 7] ?? 0)
  );
};

export const crc32 = (bytes: Uint8Array, previous = 0): number => {
  let crc = (previous ^ ALL_ONES) >>> 0;
  const blocks = bytes.length - (bytes.length % SLICES);
  let index = 0;
  for (; index < blocks; index += SLICES) {
    crc = crcBlock(bytes, index, crc);
  }
  for (; index < bytes.length; index++) {
    crc = at(TABLE, (crc ^ byteAt(bytes, index)) & LOW_BYTE) ^ (crc >>> 8);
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
