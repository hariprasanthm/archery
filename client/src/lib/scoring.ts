/** Mirror of server/src/lib/scoring.ts — used for instant on-screen scoring. The server recomputes and is authoritative. */
export type FaceId = 'wa122' | 'wa80' | 'wa40' | 'wa80-6ring' | 'wa40-3spot';
export interface FaceDef { id: FaceId; name: string; sizeCm: number; values: number[]; radii: number[]; xRadius: number; typical: string }

const tenZone = { values: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], radii: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0], xRadius: 0.05 };
export const FACES: Record<FaceId, FaceDef> = {
  wa122: { id: 'wa122', name: '122 cm 10-zone', sizeCm: 122, ...tenZone, typical: 'Outdoor recurve 70 m' },
  wa80: { id: 'wa80', name: '80 cm 10-zone', sizeCm: 80, ...tenZone, typical: 'Outdoor 50 m / 30 m' },
  wa40: { id: 'wa40', name: '40 cm 10-zone', sizeCm: 40, ...tenZone, typical: 'Indoor 18 m' },
  'wa80-6ring': { id: 'wa80-6ring', name: '80 cm 6-ring (5–10)', sizeCm: 80, values: [10, 9, 8, 7, 6, 5], radii: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1], xRadius: 1 / 12, typical: 'Outdoor compound 50 m' },
  'wa40-3spot': { id: 'wa40-3spot', name: '40 cm triple-spot (6–10)', sizeCm: 40, values: [10, 9, 8, 7, 6], radii: [0.2, 0.4, 0.6, 0.8, 1], xRadius: 0.1, typical: 'Indoor 18 m triple-spot' },
};
export const ARROW_RADIUS = 0.012;

export function scoreArrow(face: FaceId, x: number, y: number) {
  const def = FACES[face];
  const d = Math.max(0, Math.hypot(x, y) - ARROW_RADIUS);
  for (let i = 0; i < def.radii.length; i++) {
    if (d <= def.radii[i]) {
      const score = def.values[i];
      const isX = score === 10 && d <= def.xRadius;
      return { x, y, score, isX, label: isX ? 'X' : String(score) };
    }
  }
  return { x, y, score: 0, isX: false, label: 'M' };
}

/** World Archery colour for a scoring value. */
export function zoneColour(v: number) {
  if (v >= 9) return { fill: '#f2c94c', line: '#7a5c00', text: '#1a1400' };
  if (v >= 7) return { fill: '#e0403a', line: '#6b0f0b', text: '#fff' };
  if (v >= 5) return { fill: '#2f7fd8', line: '#0b2f5c', text: '#fff' };
  if (v >= 3) return { fill: '#1b1b1b', line: '#e5e5e5', text: '#fff' };
  if (v >= 1) return { fill: '#f6f6f6', line: '#222', text: '#111' };
  return { fill: '#334', line: '#556', text: '#ccd' };
}
