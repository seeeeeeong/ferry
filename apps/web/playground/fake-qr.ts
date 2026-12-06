const SIZE = 25;
const FINDERS = [
  [0, 0],
  [SIZE - 7, 0],
  [0, SIZE - 7],
] as const;

const square = (x: number, y: number, width: number): string =>
  `M${String(x)} ${String(y)}h${String(width)}v${String(width)}h-${String(width)}z`;

const isReserved = (x: number, y: number): boolean =>
  FINDERS.some(
    ([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7,
  );

export const fakeQrSvg = (): string => {
  let seed = 20_261_206;
  const next = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  let path = '';
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!isReserved(x, y) && next() < 0.47) {
        path += square(x, y, 1);
      }
    }
  }
  for (const [x, y] of FINDERS) {
    path += square(x, y, 7) + square(x + 1, y + 1, 5) + square(x + 2, y + 2, 3);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(SIZE)} ${String(SIZE)}" shape-rendering="crispEdges"><path fill="#111" fill-rule="evenodd" d="${path}"/></svg>`;
};
