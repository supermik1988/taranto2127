/**
 * La carta delle colture (C4a) come immagine di colori, preparata una volta al caricamento: lo
 * shader del suolo la legge con una sola lettura filtrata, e le versioni ridotte la tengono ferma
 * da lontano. Il quarto canale dice dove è costruito (lì la riva resta dritta).
 */
import { GROUND_COLORS } from './settings.js';
import type { Pt } from './sea.js';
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

/**
 * Celle della griglia (riga 0 a nord) il cui centro sta dentro gli anelli (regola pari-dispari):
 * vi scrive `value`, sopra quello che c'era.
 */
export function paintRings(target: Uint8Array, g: CellGrid, rings: readonly (readonly Pt[])[], value: number): void {
  const xs: number[] = [];
  for (const ring of rings) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of ring) [minY, maxY] = [Math.min(minY, y), Math.max(maxY, y)];
    const r0 = Math.max(0, Math.ceil((g.y0 - maxY) / g.stepY));
    const r1 = Math.min(g.rows - 1, Math.floor((g.y0 - minY) / g.stepY));
    for (let r = r0; r <= r1; r++) {
      const y = g.y0 - g.stepY * r;
      xs.length = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]!;
        const [xj, yj] = ring[j]!;
        if (yi > y !== yj > y) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k]! - g.x0) / g.stepX));
        const c1 = Math.min(g.cols - 1, Math.floor((xs[k + 1]! - g.x0) / g.stepX));
        for (let c = c0; c <= c1; c++) target[r * g.cols + c] = value;
      }
    }
  }
}

/** Codice della carta per le acque interne e per «non classificato». */
const INLAND_WATER = 7;
const UNCLASSIFIED = 8;

/**
 * Toglie le acque interne a terra entro `within` metri dal mare: lì la carta satellitare scambia per
 * acqua la riva bagnata e le ombre, e sulla mappa restano pozze sulla terraferma. Restituisce una
 * copia; `shore` dà i metri dalla riva (positivi in mare, negativi a terra).
 */
export function dropShoreWater(codes: Uint8Array, g: CellGrid, shore: (x: number, y: number) => number, within: number): Uint8Array {
  const out = codes.slice();
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const k = r * g.cols + c;
      if (out[k] !== INLAND_WATER) continue;
      const d = shore(g.x0 + g.stepX * c, g.y0 - g.stepY * r);
      if (d >= -within) out[k] = UNCLASSIFIED;
    }
  }
  return out;
}

/** Colori del suolo di città dove la carta dice «costruito» (C4c, `stile-citta.json`, suolo). */
export interface UrbanGround {
  /** Per cella (riga 0 a nord): 0 nessuna area, 1 area grigia (industria), 2 area verde (parchi). */
  uses: Uint8Array;
  built: string;
  grey: string;
  green: string;
}

/**
 * Pixel RGBA sRGB, riga 0 a sud come vuole una texture; alfa 255 dove è costruito. Nelle aree industriali
 * anche «non classificato» è grigio: sono piazzali che il satellite scambiava per acqua (C5).
 */
export function cropColors(codes: Uint8Array, g: CellGrid, urban?: UrbanGround): Uint8Array<ArrayBuffer> {
  const town = urban && { built: rgb(urban.built), grey: rgb(urban.grey), green: rgb(urban.green) };
  const out = new Uint8Array(g.cols * g.rows * 4);
  for (let r = 0; r < g.rows; r++) {
    const y = g.y0 - g.stepY * r;
    const row = g.rows - 1 - r;
    for (let c = 0; c < g.cols; c++) {
      const code = codes[r * g.cols + c]!;
      const use = urban ? urban.uses[r * g.cols + c]! : 0;
      const [red, green, blue] =
        town && use === 2 ? town.green : town && use === 1 && code === UNCLASSIFIED ? town.grey : town && code === 6 ? (use === 1 ? town.grey : town.built) : cropColor(code, g.x0 + g.stepX * c, y);
      const k = 4 * (row * g.cols + c);
      out[k] = red;
      out[k + 1] = green;
      out[k + 2] = blue;
      out[k + 3] = code === 6 ? 255 : 0;
    }
  }
  return out;
}
