/** Geometria piana per gli script: aree, centri, ritagli, arrotondamenti. */
import type { Pt } from './projection.js';

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Area con segno: positiva per gli anelli in senso antiorario (x verso est, y verso nord). */
export function signedArea(ring: Pt[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length]!;
    const b = ring[i]!;
    s += (a[0] + b[0]) * (b[1] - a[1]);
  }
  return s / 2;
}

/** Media dei vertici: basta per decidere dove sta una sagoma. */
export function vertexMean(ring: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
  }
  return [x / ring.length, y / ring.length];
}

/** Baricentro dell'area (per i luoghi simbolo). */
export function areaCentroid(ring: Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    const k = p[0] * q[1] - q[0] * p[1];
    a += k;
    cx += (p[0] + q[0]) * k;
    cy += (p[1] + q[1]) * k;
  }
  return Math.abs(a) < 1e-9 ? vertexMean(ring) : [cx / (3 * a), cy / (3 * a)];
}

export function inside(p: Pt, r: Rect): boolean {
  return p[0] > r.minX && p[0] < r.maxX && p[1] > r.minY && p[1] < r.maxY;
}

/** Arrotonda al metro e toglie i punti ripetuti (anche la chiusura dell'anello). */
export function roundRing(ring: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const [x, y] of ring) {
    const p: Pt = [Math.round(x), Math.round(y)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (out.length > 1 && first && last && first[0] === last[0] && first[1] === last[1]) out.pop();
  return out;
}

export function roundLine(line: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const [x, y] of line) {
    const p: Pt = [Math.round(x), Math.round(y)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
}

/** Orienta l'anello: antiorario se `ccw`, altrimenti orario. */
export function orient(ring: Pt[], ccw: boolean): Pt[] {
  return signedArea(ring) > 0 === ccw ? ring : ring.slice().reverse();
}

/**
 * I pezzi della linea dentro il rettangolo; ogni pezzo tiene anche il punto subito fuori a ciascun
 * capo, così le strade arrivano fino al bordo.
 */
export function piecesInside(line: Pt[], r: Rect): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  line.forEach((p, i) => {
    if (inside(p, r)) {
      if (cur.length === 0 && i > 0) cur.push(line[i - 1]!);
      cur.push(p);
    } else if (cur.length > 0) {
      cur.push(p);
      out.push(cur);
      cur = [];
    } else if (i > 0 && segmentCrosses(line[i - 1]!, p, r)) {
      // Entrambi i capi fuori, ma il tratto attraversa il rettangolo (per esempio ne taglia un angolo).
      out.push([line[i - 1]!, p]);
    }
  });
  if (cur.length > 0) out.push(cur);
  return out.filter((piece) => piece.length >= 2);
}

/** Il segmento ab attraversa il rettangolo? (Liang-Barsky) */
function segmentCrosses(a: Pt, b: Pt, r: Rect): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, a[0] - r.minX],
    [dx, r.maxX - a[0]],
    [-dy, a[1] - r.minY],
    [dy, r.maxY - a[1]],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}
