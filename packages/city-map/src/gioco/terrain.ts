/**
 * Il terreno nudo (C4a, `terreno.png`) come maglia di triangoli: fitta nella zona giocabile, più
 * larga nella zona delle mappe e fuori. Qui solo numeri: la geometria di three.js la fa `ground.ts`.
 * Coordinate: x verso est e y verso nord, in metri dal centro del plastico.
 */
import { MESH_MARGIN, MESH_STEPS, SEABED } from './settings.js';

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Griglia di celle: il centro della cella (r, c) è x = x0 + stepX·c, y = y0 − stepY·r (riga 0 a nord). */
export interface CellGrid {
  x0: number;
  y0: number;
  stepX: number;
  stepY: number;
  cols: number;
  rows: number;
}

/** Quote della griglia del terreno, in decimetri, con interpolazione bilineare tra i centri delle celle. */
export class HeightGrid {
  constructor(
    readonly grid: CellGrid,
    private readonly decimeters: Uint16Array,
  ) {
    if (decimeters.length !== grid.cols * grid.rows) throw new Error('Terreno: numero di quote diverso dalla griglia');
  }

  /** Il riquadro dei centri delle celle. */
  get box(): Rect {
    const g = this.grid;
    return { minX: g.x0, maxX: g.x0 + g.stepX * (g.cols - 1), maxY: g.y0, minY: g.y0 - g.stepY * (g.rows - 1) };
  }

  /** Quota in metri; fuori dalla griglia, zero. */
  at(x: number, y: number): number {
    const g = this.grid;
    const c = (x - g.x0) / g.stepX;
    const r = (g.y0 - y) / g.stepY;
    if (!(c >= 0 && r >= 0 && c <= g.cols - 1 && r <= g.rows - 1)) return 0;
    const c0 = Math.min(g.cols - 2, Math.floor(c));
    const r0 = Math.min(g.rows - 2, Math.floor(r));
    const fc = c - c0;
    const fr = r - r0;
    const k = r0 * g.cols + c0;
    const d = this.decimeters;
    const top = d[k]! * (1 - fc) + d[k + 1]! * fc;
    const bottom = d[k + g.cols]! * (1 - fc) + d[k + g.cols + 1]! * fc;
    return (top * (1 - fr) + bottom * fr) / 10;
  }
}

/** Decimetri dai pixel RGBA del PNG del terreno: rosso·256 + verde. */
export function decimetersFromRgba(rgba: Uint8Array | Uint8ClampedArray): Uint16Array {
  const out = new Uint16Array(rgba.length / 4);
  for (let k = 0; k < out.length; k++) out[k] = rgba[4 * k]! * 256 + rgba[4 * k + 1]!;
  return out;
}

/**
 * Le coordinate dei vertici lungo un asse, da `min` a `max`: passo fitto dentro `fine`, medio
 * dentro `middle`, largo fuori. Non si salta mai oltre l'inizio di una fascia più fitta.
 */
export function meshAxis(min: number, max: number, middle: [number, number], fine: [number, number], steps: readonly number[] = MESH_STEPS): number[] {
  const out: number[] = [];
  let x = min;
  while (x < max) {
    out.push(x);
    const step = x >= fine[0] && x < fine[1] ? steps[0]! : x >= middle[0] && x < middle[1] ? steps[1]! : steps[2]!;
    const nextStart = Math.min(...[middle[0], fine[0]].filter((b) => b > x), Infinity);
    x = Math.min(x + step, nextStart);
  }
  out.push(max);
  return out;
}

/** Il primo indice i con axis[i] <= v < axis[i + 1] (ricerca binaria; v dentro l'asse). */
function cell(axis: readonly number[], v: number): number {
  let lo = 0;
  let hi = axis.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (axis[m]! <= v) lo = m;
    else hi = m;
  }
  return lo;
}

/**
 * La maglia del terreno: vertici su `xs` × `ys` (ys dal sud al nord). Il mare (quota zero nei dati)
 * scende al fondale, sotto l'acqua piatta a zero.
 */
export class TerrainMesh {
  readonly heights: Float32Array;

  constructor(
    readonly xs: number[],
    readonly ys: number[],
    source: (x: number, y: number) => number,
  ) {
    this.heights = new Float32Array(xs.length * ys.length);
    for (let j = 0; j < ys.length; j++) {
      for (let i = 0; i < xs.length; i++) {
        const h = source(xs[i]!, ys[j]!);
        this.heights[j * xs.length + i] = h <= 0.05 ? SEABED : h;
      }
    }
  }

  /** Maglia per la griglia del terreno: 30 m nella zona giocabile più il margine, 60 m nelle mappe, 150 m fuori. */
  static forArea(heights: HeightGrid, maps: Rect, play: Rect): TerrainMesh {
    const b = heights.box;
    const xs = meshAxis(b.minX, b.maxX, [maps.minX, maps.maxX], [play.minX - MESH_MARGIN, play.maxX + MESH_MARGIN]);
    const ys = meshAxis(b.minY, b.maxY, [maps.minY, maps.maxY], [play.minY - MESH_MARGIN, play.maxY + MESH_MARGIN]);
    return new TerrainMesh(xs, ys, (x, y) => heights.at(x, y));
  }

  get box(): Rect {
    return { minX: this.xs[0]!, maxX: this.xs[this.xs.length - 1]!, minY: this.ys[0]!, maxY: this.ys[this.ys.length - 1]! };
  }

  /**
   * Quota della superficie disegnata (gli stessi triangoli che si vedono), in metri. Fuori dalla
   * maglia, zero. In ogni quadrato la diagonale va da (i, j) a (i + 1, j + 1).
   */
  heightAt(x: number, y: number): number {
    const { xs, ys } = this;
    if (!(x > xs[0]! && x < xs[xs.length - 1]! && y > ys[0]! && y < ys[ys.length - 1]!)) return 0;
    const i = cell(xs, x);
    const j = cell(ys, y);
    const fx = (x - xs[i]!) / (xs[i + 1]! - xs[i]!);
    const fy = (y - ys[j]!) / (ys[j + 1]! - ys[j]!);
    const n = xs.length;
    const k = j * n + i;
    const h = this.heights;
    const a = h[k]!;
    const b = h[k + 1]!;
    const c = h[k + n]!;
    const d = h[k + n + 1]!;
    return fx >= fy ? a + (b - a) * fx + (d - b) * fy : a + (d - c) * fx + (c - a) * fy;
  }

  /**
   * Posizioni per three.js (x, quota, −y) e indici dei triangoli, rivolti verso l'alto con la
   * stessa diagonale di `heightAt`.
   */
  buffers(): { positions: Float32Array; indices: Uint32Array } {
    const { xs, ys, heights } = this;
    const n = xs.length;
    const m = ys.length;
    const positions = new Float32Array(n * m * 3);
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        positions[3 * k] = xs[i]!;
        positions[3 * k + 1] = heights[k]!;
        positions[3 * k + 2] = -ys[j]!;
      }
    }
    const indices = new Uint32Array((n - 1) * (m - 1) * 6);
    let o = 0;
    for (let j = 0; j < m - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        const b = a + 1;
        const c = a + n;
        const d = c + 1;
        // In three.js z = −y: (a, b, d) e (a, d, c) guardano in alto.
        indices.set([a, b, d, a, d, c], o);
        o += 6;
      }
    }
    return { positions, indices };
  }
}
