/**
 * La carta delle colture (C4a) come immagine di colori, preparata una volta al caricamento: lo
 * shader del suolo la legge con una sola lettura filtrata, e le versioni ridotte la tengono ferma
 * da lontano. Il quarto canale dice dove è costruito (lì la riva resta dritta).
 */
import { GROUND_COLORS } from './settings.js';
import type { CellGrid } from './terrain.js';

/** Lato dei riquadri in cui i seminativi cambiano tinta (grano, verde, stoppie), in metri. */
export const ARABLE_PATCH = 110;

const rgb = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Caso ripetibile da due interi: stessi riquadri, stessa tinta, a ogni apertura. */
export function patchHash(i: number, j: number): number {
  let h = (Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Colore sRGB per codice di classe; i seminativi dipendono dal riquadro. */
export function cropColor(code: number, x: number, y: number): [number, number, number] {
  const c = GROUND_COLORS;
  switch (code) {
    case 1: {
      const h = patchHash(Math.floor(x / ARABLE_PATCH), Math.floor(y / ARABLE_PATCH));
      return rgb(h < 0.4 ? c.arable[0] : h < 0.7 ? c.arable[1] : c.arable[2]);
    }
    case 2:
      return rgb(c.olives);
    case 3:
      return rgb(c.greenhouses);
    case 4:
      return rgb(c.bare);
    case 5:
      return rgb(c.woods);
    case 6:
      return rgb(c.built);
    case 7:
      return rgb(c.inlandWater);
    default:
      return rgb(c.meadow); // mare (0), non classificato (8) e altro
  }
}

/** Pixel RGBA sRGB, riga 0 a sud come vuole una texture; alfa 255 dove è costruito. */
export function cropColors(codes: Uint8Array, g: CellGrid): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(g.cols * g.rows * 4);
  for (let r = 0; r < g.rows; r++) {
    const y = g.y0 - g.stepY * r;
    const row = g.rows - 1 - r;
    for (let c = 0; c < g.cols; c++) {
      const code = codes[r * g.cols + c]!;
      const [red, green, blue] = cropColor(code, g.x0 + g.stepX * c, y);
      const k = 4 * (row * g.cols + c);
      out[k] = red;
      out[k + 1] = green;
      out[k + 2] = blue;
      out[k + 3] = code === 6 ? 255 : 0;
    }
  }
  return out;
}
