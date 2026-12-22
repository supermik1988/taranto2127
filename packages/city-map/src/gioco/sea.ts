/**
 * Il mare (C4a, `mare.json`) come mappa di distanze dalla riva, per lo shader del suolo: positiva
 * in mare, negativa a terra, in metri. Si salva in un byte: valore = 128 + distanza / 2.
 */
import type { Rect } from './terrain.js';

export type Pt = [number, number];
/** Un poligono: il contorno e poi i buchi. */
export type Polygon = Pt[][];

/** Una griglia di celle quadrate che copre il riquadro; la riga 0 è a sud. */
export interface SquareGrid {
  x0: number;
  y0: number;
  cell: number;
  cols: number;
  rows: number;
}

export function gridOver(r: Rect, cell: number): SquareGrid {
  return { x0: r.minX, y0: r.minY, cell, cols: Math.ceil((r.maxX - r.minX) / cell), rows: Math.ceil((r.maxY - r.minY) / cell) };
}

/** 1 dove il centro della cella è in mare (regola pari-dispari su tutti gli anelli), 0 altrove. */
export function seaMask(g: SquareGrid, polygons: readonly Polygon[]): Uint8Array {
  const mask = new Uint8Array(g.cols * g.rows);
  const rings = polygons.flat();
  const crossings: number[] = [];
  for (let r = 0; r < g.rows; r++) {
    const y = g.y0 + (r + 0.5) * g.cell;
    crossings.length = 0;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]!;
        const [xj, yj] = ring[j]!;
        if (yi > y !== yj > y) crossings.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((crossings[k]! - g.x0) / g.cell - 0.5));
      const c1 = Math.min(g.cols - 1, Math.floor((crossings[k + 1]! - g.x0) / g.cell - 0.5));
      for (let c = c0; c <= c1; c++) mask[r * g.cols + c] = 1;
    }
  }
  return mask;
}

/**
 * Distanza (in celle, metrica 3-4 divisa per 3) dalla cella più vicina della classe opposta.
 * Due passate: errore massimo circa l'8 % rispetto alla distanza vera.
 */
function chamfer(mask: Uint8Array, cols: number, rows: number, cap: number): Float32Array {
  const big = cap * 3 + 4;
  const d = new Float32Array(mask.length);
  for (let k = 0; k < mask.length; k++) {
    const r = Math.floor(k / cols);
    const c = k - r * cols;
    const v = mask[k]!;
    const border =
      (c > 0 && mask[k - 1] !== v) || (c < cols - 1 && mask[k + 1] !== v) || (r > 0 && mask[k - cols] !== v) || (r < rows - 1 && mask[k + cols] !== v);
    d[k] = border ? 1.5 : big; // la riva sta a metà tra due celle
  }
  const relax = (k: number, n: number, w: number) => {
    if (mask[n] === mask[k] && d[n]! + w < d[k]!) d[k] = d[n]! + w;
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c;
      if (c > 0) relax(k, k - 1, 3);
      if (r > 0) {
        relax(k, k - cols, 3);
        if (c > 0) relax(k, k - cols - 1, 4);
        if (c < cols - 1) relax(k, k - cols + 1, 4);
      }
    }
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      const k = r * cols + c;
      if (c < cols - 1) relax(k, k + 1, 3);
      if (r < rows - 1) {
        relax(k, k + cols, 3);
        if (c < cols - 1) relax(k, k + cols + 1, 4);
        if (c > 0) relax(k, k + cols - 1, 4);
      }
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = d[k]! / 3;
  return d;
}

/** Distanza con segno dalla riva in un byte per cella: 128 + metri / 2, limitata a ±`max` metri. */
export function signedDistanceBytes(mask: Uint8Array, g: SquareGrid, max: number): Uint8Array<ArrayBuffer> {
  const cap = Math.ceil(max / g.cell) + 1;
  const d = chamfer(mask, g.cols, g.rows, cap);
  const out = new Uint8Array(mask.length);
  for (let k = 0; k < mask.length; k++) {
    // Arrotondato allo stesso modo in mare e a terra.
    const half = Math.round(Math.min(max, d[k]! * g.cell) / 2);
    out[k] = Math.max(0, Math.min(255, 128 + (mask[k] ? half : -half)));
  }
  return out;
}

/** La distanza in metri letta da un byte della mappa. */
export const metersFromByte = (b: number): number => (b - 128) * 2;
