/**
 * Griglie: poligoni riempiti su una griglia e terreno nudo stimato dal modello della superficie.
 * Una griglia ha il centro della cella (r, c) in x = x0 + step·c, y = y0 − step·r (riga 0 a nord).
 */
import type { Pt } from './projection.js';

export interface Grid {
  cols: number;
  rows: number;
  x0: number;
  y0: number;
  step: number;
}

/**
 * 1 dove il centro della cella sta dentro i poligoni, regola pari-dispari su tutti gli anelli
 * (così i buchi restano vuoti).
 */
export function fillRings(grid: Grid, rings: Pt[][]): Uint8Array {
  const out = new Uint8Array(grid.cols * grid.rows);
  const edges: [number, number, number, number][] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      if (a[1] !== b[1]) edges.push([a[0], a[1], b[0], b[1]]);
    }
  }
  const xs: number[] = [];
  for (let r = 0; r < grid.rows; r++) {
    const y = grid.y0 - grid.step * r;
    xs.length = 0;
    for (const [ax, ay, bx, by] of edges) {
      if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k]! - grid.x0) / grid.step));
      const c1 = Math.min(grid.cols - 1, Math.ceil((xs[k + 1]! - grid.x0) / grid.step) - 1);
      for (let c = c0; c <= c1; c++) out[r * grid.cols + c] = 1;
    }
  }
  return out;
}

/** Minimo o massimo su una finestra k×k (separabile, bordi ripetuti); le celle escluse valgono `empty`. */
function windowFilter(
  a: Float64Array,
  keep: Uint8Array,
  cols: number,
  rows: number,
  k: number,
  pick: (p: number, q: number) => number,
  empty: number,
): Float64Array {
  const half = k >> 1;
  const src = a.map((v, i) => (keep[i] ? v : empty));
  const mid = new Float64Array(src.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let v = empty;
      for (let d = -half; d <= half; d++) v = pick(v, src[Math.min(rows - 1, Math.max(0, r + d)) * cols + c]!);
      mid[r * cols + c] = v;
    }
  }
  const out = new Float64Array(src.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let v = empty;
      for (let d = -half; d <= half; d++) v = pick(v, mid[r * cols + Math.min(cols - 1, Math.max(0, c + d))]!);
      out[r * cols + c] = v;
    }
  }
  return out;
}

/** Media su 3×3 dei soli valori di terra (bordi ripetuti); il mare resta 0. */
function landMean3(a: Float64Array, land: Uint8Array, cols: number, rows: number): Float64Array {
  const out = new Float64Array(a.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!land[r * cols + c]) continue;
      let s = 0;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const i = Math.min(rows - 1, Math.max(0, r + dr)) * cols + Math.min(cols - 1, Math.max(0, c + dc));
          if (land[i]) {
            s += a[i]!;
            n += 1;
          }
        }
      }
      out[r * cols + c] = s / Math.max(n, 1e-6);
    }
  }
  return out;
}

export interface BareEarthOptions {
  /** Lato della finestra dell'apertura, in celle (9 × 30 m = 270 m). */
  openingCells: number;
  /** Di quanto il terreno nudo può superare la superficie misurata, in metri. */
  maxAboveSurface: number;
  /** Quota minima della terra: lo zero resta solo al mare. */
  landFloor: number;
  /** Verso i bordi della griglia il rilievo scende alla quota minima: da `edgeStart` metri dal bordo per `edgeWidth` metri. */
  edgeStart: number;
  edgeWidth: number;
}

/**
 * Dal modello della superficie (case e chiome comprese) al terreno nudo: apertura (minimo poi
 * massimo) che toglie edifici e alberi e lascia gravine e scarpate, poi due medie 3×3 e il tetto
 * sopra la superficie misurata. Le celle di
 * mare non contano e restano a zero.
 */
export function bareEarth(surface: Float64Array, land: Uint8Array, grid: Grid, o: BareEarthOptions): Float64Array {
  const { cols, rows, step } = grid;
  const h = surface.map((v, i) => (land[i] ? Math.max(v, 0) : 0));
  const eroded = windowFilter(h, land, cols, rows, o.openingCells, Math.min, 1e9);
  const opened = windowFilter(eroded, land, cols, rows, o.openingCells, Math.max, -1e9);
  const smooth = landMean3(landMean3(opened, land, cols, rows), land, cols, rows);
  const out = new Float64Array(h.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!land[i]) continue;
      // Il tetto viene dopo le medie: le medie possono alzare il fondo di una gravina.
      const v = Math.max(Math.min(smooth[i]!, h[i]! + o.maxAboveSurface), o.landFloor);
      const edge = Math.min(r, rows - 1 - r, c, cols - 1 - c) * step;
      const t = Math.min(1, Math.max(0, (edge - o.edgeStart) / o.edgeWidth));
      out[i] = o.landFloor + (v - o.landFloor) * t * t * (3 - 2 * t);
    }
  }
  return out;
}

/**
 * Toglie l'acqua che non c'è (scheda C5): una cella con il codice `water` resta solo se sta in uno
 * degli specchi d'acqua, o a una cella da uno di essi; altrimenti diventa `other`. Il satellite scambia
 * per acqua le superfici scure e bagnate, soprattutto nell'area industriale.
 */
export function keepRealWater(codes: Uint8Array, grid: Grid, bodies: Pt[][][], water: number, other: number): Uint8Array {
  const real = new Uint8Array(codes.length);
  // Uno per volta: riempiti insieme, due specchi sovrapposti si annullerebbero (regola pari-dispari).
  for (const rings of bodies) fillRings(grid, rings).forEach((v, k) => {
      if (v === 1) real[k] = 1;
    });
  const near = (c: number, r: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const [cc, rr] = [c + dc, r + dr];
        if (cc >= 0 && rr >= 0 && cc < grid.cols && rr < grid.rows && real[rr * grid.cols + cc] === 1) return true;
      }
    }
    return false;
  };
  return codes.map((v, k) => (v === water && !near(k % grid.cols, Math.floor(k / grid.cols)) ? other : v));
}
