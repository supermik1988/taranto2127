/**
 * La linea tratteggiata della zona giocabile, come striscia sul terreno. Ogni vertice porta il lato
 * verso cui allargarsi e la distanza percorsa lungo il confine: lo shader la tiene larga uguale
 * sullo schermo e disegna i tratti.
 */
import { BORDER } from './settings.js';
import type { Rect } from './terrain.js';

export interface BorderBuffers {
  /** x, quota, −y per vertice (three.js). */
  positions: Float32Array;
  /** Verso di allargamento (x, z di three.js) e metri percorsi lungo il confine. */
  sides: Float32Array;
  indices: Uint32Array;
}

export function borderBuffers(r: Rect, height: (x: number, y: number) => number): BorderBuffers {
  const corners: [number, number][] = [
    [r.minX, r.minY],
    [r.maxX, r.minY],
    [r.maxX, r.maxY],
    [r.minX, r.maxY],
  ];
  const pos: number[] = [];
  const side: number[] = [];
  const idx: number[] = [];
  let walked = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = corners[i]!;
    const [x2, y2] = corners[(i + 1) % 4]!;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const n = Math.ceil(len / BORDER.step);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      const base = pos.length / 3;
      for (const s of [1, -1]) {
        pos.push(x, height(x, y) + BORDER.lift, -y);
        side.push(nx * s, -ny * s, walked + len * t);
      }
      if (k > 0) idx.push(base - 2, base - 1, base, base - 1, base + 1, base);
    }
    walked += len;
  }
  return { positions: new Float32Array(pos), sides: new Float32Array(side), indices: new Uint32Array(idx) };
}

/** Larghezza della linea in metri, per una telecamera a `distance` metri: costante sullo schermo. */
export const borderWidth = (distance: number): number => Math.max(BORDER.widthMin, distance * BORDER.widthPerMeter);
