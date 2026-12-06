export type RadarMode = 'scan' | 'normal' | 'compact';

export interface RadarGeometry {
  readonly height: number;
  readonly centerY: number;
  readonly rings: readonly [number, number, number];
  readonly orb: number;
}

export interface RadarDevice {
  readonly id: string;
  readonly ring: 1 | 2;
}

export interface Placement {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface RadarLayout {
  readonly placed: readonly Placement[];
  readonly overflow: readonly string[];
}

export interface RadarRequest {
  readonly width: number;
  readonly mode: RadarMode;
  readonly devices: readonly RadarDevice[];
}

export const BUBBLE_WIDTH = 92;
export const MIN_DISTANCE = 96;
const LABEL_HEIGHT = 22;
const STEP_DEGREES = 5;

export const GEOMETRY: Readonly<Record<RadarMode, RadarGeometry>> = {
  scan: { height: 320, centerY: 160, rings: [96, 128, 160], orb: 52 },
  normal: { height: 256, centerY: 126, rings: [52, 96, 140], orb: 52 },
  compact: { height: 236, centerY: 114, rings: [40, 90, 114], orb: 42 },
};

const hashOf = (text: string): number => {
  let hash = 2_166_136_261;
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16_777_619);
  }
  return hash >>> 0;
};

export const preferredAngle = (id: string): number =>
  (hashOf(id) % (360 / STEP_DEGREES)) * STEP_DEGREES;

const angularDistance = (a: number, b: number): number => {
  const difference = Math.abs(a - b) % 360;
  return Math.min(difference, 360 - difference);
};

const candidates = (preferred: number): number[] =>
  Array.from(
    { length: 360 / STEP_DEGREES },
    (_, index) => index * STEP_DEGREES,
  ).sort(
    (a, b) =>
      angularDistance(a, preferred) - angularDistance(b, preferred) || a - b,
  );

const pointAt = (
  request: RadarRequest,
  ring: 1 | 2,
  degrees: number,
): { x: number; y: number } => {
  const geometry = GEOMETRY[request.mode];
  const radius = geometry.rings[ring];
  const radians = (degrees * Math.PI) / 180;
  return {
    x: request.width / 2 + radius * Math.cos(radians),
    y: geometry.centerY + radius * Math.sin(radians),
  };
};

const fits = (
  request: RadarRequest,
  point: { x: number; y: number },
): boolean => {
  const { height, orb } = GEOMETRY[request.mode];
  const half = BUBBLE_WIDTH / 2;
  return (
    point.x - half >= 0 &&
    point.x + half <= request.width &&
    point.y - orb / 2 >= 0 &&
    point.y + orb / 2 + LABEL_HEIGHT <= height
  );
};

const isClear = (
  point: { x: number; y: number },
  placed: readonly Placement[],
): boolean =>
  placed.every(
    (other) => Math.hypot(other.x - point.x, other.y - point.y) >= MIN_DISTANCE,
  );

const findSpot = (
  request: RadarRequest,
  device: RadarDevice,
  placed: readonly Placement[],
): Placement | undefined => {
  for (const degrees of candidates(preferredAngle(device.id))) {
    const point = pointAt(request, device.ring, degrees);
    if (fits(request, point) && isClear(point, placed)) {
      return { id: device.id, ...point };
    }
  }
  return undefined;
};

export const layoutRadar = (request: RadarRequest): RadarLayout => {
  if (request.mode === 'scan') {
    return { placed: [], overflow: [] };
  }
  const placed: Placement[] = [];
  const overflow: string[] = [];
  for (const device of request.devices) {
    const spot = findSpot(request, device, placed);
    if (spot) {
      placed.push(spot);
    } else {
      overflow.push(device.id);
    }
  }
  return { placed, overflow };
};
