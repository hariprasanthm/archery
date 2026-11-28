/**
 * Target face geometry. Coordinates are normalised: (0,0) is the centre and the
 * full printed face radius is 1. An arrow position is the shaft centre. An arrow
 * touching a dividing line scores the higher value (World Archery "line cutter"
 * principle), modelled by subtracting the shaft radius before the ring lookup.
 */
export type FaceId = 'wa122' | 'wa80' | 'wa40' | 'wa80-6ring' | 'wa40-3spot';

export interface FaceDef {
  id: FaceId;
  name: string;
  sizeCm: number;
  /** zone values, innermost first */
  values: number[];
  /** outer radius of each zone (fraction of printed face radius), aligned with values */
  radii: number[];
  /** radius of the inner 10 (X) */
  xRadius: number;
  typical: string;
}

const tenZone = { values: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], radii: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0], xRadius: 0.05 };

export const FACES: Record<FaceId, FaceDef> = {
  wa122: { id: 'wa122', name: '122 cm 10-zone', sizeCm: 122, ...tenZone, typical: 'Outdoor recurve 70 m' },
  wa80: { id: 'wa80', name: '80 cm 10-zone', sizeCm: 80, ...tenZone, typical: 'Outdoor 50 m / 30 m' },
  wa40: { id: 'wa40', name: '40 cm 10-zone', sizeCm: 40, ...tenZone, typical: 'Indoor 18 m' },
  'wa80-6ring': {
    id: 'wa80-6ring', name: '80 cm 6-ring (5–10)', sizeCm: 80,
    values: [10, 9, 8, 7, 6, 5], radii: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1], xRadius: 1 / 12,
    typical: 'Outdoor compound 50 m',
  },
  'wa40-3spot': {
    id: 'wa40-3spot', name: '40 cm single spot of a triple face (6–10)', sizeCm: 40,
    values: [10, 9, 8, 7, 6], radii: [0.2, 0.4, 0.6, 0.8, 1], xRadius: 0.1,
    typical: 'Indoor 18 m triple-spot',
  },
};

export const ARROW_RADIUS = 0.012;

export interface ArrowResult { x: number; y: number; score: number; label: string; isX: boolean }

export function scoreArrow(face: FaceId, x: number, y: number, arrowRadius = ARROW_RADIUS): ArrowResult {
  const def = FACES[face];
  if (!def) throw new Error('Unknown face');
  const d = Math.max(0, Math.hypot(x, y) - arrowRadius);
  for (let i = 0; i < def.radii.length; i++) {
    if (d <= def.radii[i]) {
      const score = def.values[i];
      const isX = score === 10 && d <= def.xRadius;
      return { x, y, score, isX, label: isX ? 'X' : String(score) };
    }
  }
  return { x, y, score: 0, isX: false, label: 'M' };
}

export const endTotal = (arrows: { score: number }[]) => arrows.reduce((s, a) => s + a.score, 0);

/** Recurve set system: 2 set points for winning an end, 1 each for a tie. */
export function setPoints(a: number[], b: number[]) {
  let pa = 0;
  let pb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] > b[i]) pa += 2;
    else if (b[i] > a[i]) pb += 2;
    else { pa += 1; pb += 1; }
  }
  return { a: pa, b: pb };
}
