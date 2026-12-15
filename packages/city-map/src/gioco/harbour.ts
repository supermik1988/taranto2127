/**
 * Il mare che si usa (C4d): pontili con le barche ormeggiate, frangiflutti di scogli e i pali delle
 * cozze nel Mar Piccolo. Qui solo numeri: la geometria di three.js la fa `harbour-mesh.ts`. Tutto a
 * regole fisse dal punto: stesse barche e stessi pali a ogni apertura.
 * Coordinate: x verso est e y verso nord, in metri dal centro del plastico.
 */
import * as THREE from 'three';
import { insideRing, signedArea, type Bounds } from './buildings.js';
import { patchHash } from './crops.js';
import type { Pt } from './sea.js';

/** Le regole di `stile-citta.json` per il mare che si usa. */
export interface HarbourStyle {
  /** Pontili: larghezza, quota dell'impalcato, pali (passo, metri sott'acqua). */
  pontili: { largo: number; alto: number; paliOgni: number; paliSotto: number; colore: string; pali: string };
  /** Barche: una ogni `ogni` metri per lato, `stacco` metri dal pontile, lontane dalla riva, una parte dei posti vuota. */
  barche: { ogni: number; lunghe: number[]; larghe: number; stacco: number; daRiva: number; piene: number; scafi: string[]; coperta: string };
  /** Frangiflutti: argine di scogli con la cima sopra l'acqua. */
  frangiflutti: { largo: number; alto: number; sotto: number; colore: string };
  /** Pali delle cozze: campi a filari dentro l'anello del Mar Piccolo, lontani dalla riva. */
  cozze: {
    nota: string;
    /** Colore della corda con i galleggianti. */
    corde: string;
    anello: number[][];
    campo: number;
    pieni: number;
    daRiva: number;
    filariOgni: number;
    paliOgni: number;
    alti: number;
    /** Metri di palo sott'acqua. */
    sotto: number;
    grosso: number;
    /** Da lontano: quota di pali e filari disegnati al limite della distanza. */
    lontani: number;
    /** Tutti i pali fino a questa frazione della distanza massima, poi si diradano. */
    pieniFinoA: number;
    colore: string;
    riquadro: number;
  };
}

export interface HarbourData {
  /** Pontili come linee, pontili e frangiflutti come anelli (C4a, `costa.json`). */
  pontili: Pt[][];
  pontiliAree: Pt[][];
  frangiflutti: Pt[][];
  frangifluttiAree: Pt[][];
}

export interface Boat {
  x: number;
  y: number;
  /** Verso della prua, in radianti dall'est. */
  angle: number;
  length: number;
  /** Indice del colore dello scafo. */
  hull: number;
}

/** Nastro piatto lungo una linea, a quota fissa: triangoli con le normali in su. */
export interface Flat {
  positions: number[];
  normals: number[];
}

export interface Harbour {
  decks: Flat;
  /** Pali sotto i pontili: x, y. */
  piles: Pt[];
  boats: Boat[];
  /** Scogliere: triangoli con le normali. */
  rocks: Flat;
}

const between = (range: readonly number[], t: number) => range[0]! + (range[1]! - range[0]!) * t;

/** Punti a passo fisso lungo una linea, con la direzione e i metri dall'inizio. */
export function stations(line: readonly Pt[], every: number, from = every / 2): { x: number; y: number; ux: number; uy: number; at: number }[] {
  const out: { x: number; y: number; ux: number; uy: number; at: number }[] = [];
  let walked = 0;
  let next = from;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    for (; next <= walked + len; next += every) out.push({ x: a[0] + ux * (next - walked), y: a[1] + uy * (next - walked), ux, uy, at: next });
    walked += len;
  }
  return out;
}

/** Un nastro di larghezza `width` lungo la linea, alla quota `z`. */
function ribbon(out: Flat, line: readonly Pt[], width: number, z: number): void {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const nx = (-(b[1] - a[1]) / len) * (width / 2);
    const ny = ((b[0] - a[0]) / len) * (width / 2);
    // Si allunga di mezzo lato: i tratti si sovrappongono e non restano buchi sui gomiti.
    const ex = ((b[0] - a[0]) / len) * (width / 2);
    const ey = ((b[1] - a[1]) / len) * (width / 2);
    const p = (x: number, y: number) => [x, z, -y];
    const q = [p(a[0] + nx - ex, a[1] + ny - ey), p(a[0] - nx - ex, a[1] - ny - ey), p(b[0] - nx + ex, b[1] - ny + ey), p(b[0] + nx + ex, b[1] + ny + ey)];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.positions.push(...q[k]!);
      out.normals.push(0, 1, 0);
    }
  }
}

/**
 * Argine di scogli lungo la linea: sezione a trapezio, cima larga metà della base, alta `top` sopra
 * l'acqua e base `below` sotto. Normali di ogni faccia.
 */
export function mound(out: Flat, line: readonly Pt[], width: number, top: number, below: number): void {
  const half = width / 2;
  const crest = width / 4;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [nx, ny] = [-uy, ux];
    const ext = crest; // i tratti si sovrappongono sui gomiti
    const at = (p: Pt, side: number, w: number, z: number, s: number) => [p[0] + nx * w * side + ux * s, z, -(p[1] + ny * w * side + uy * s)];
    for (const side of [1, -1]) {
      // fianco: quattro punti, base larga e cima stretta
      const s0 = at(a, side, half, -below, -ext);
      const s1 = at(b, side, half, -below, ext);
      const t1 = at(b, side, crest, top, ext);
      const t0 = at(a, side, crest, top, -ext);
      const quad = side > 0 ? [s0, t0, t1, s0, t1, s1] : [s0, s1, t1, s0, t1, t0];
      const slope = (half - crest) / (top + below);
      const n = [nx * side, slope, -ny * side];
      const l = Math.hypot(n[0]!, n[1]!, n[2]!);
      for (const v of quad) {
        out.positions.push(...v);
        out.normals.push(n[0]! / l, n[1]! / l, n[2]! / l);
      }
    }
    // cima piatta
    const c = [at(a, 1, crest, top, -ext), at(a, -1, crest, top, -ext), at(b, -1, crest, top, ext), at(b, 1, crest, top, ext)];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.positions.push(...c[k]!);
      out.normals.push(0, 1, 0);
    }
  }
}

/** Riempie un anello alla quota `z` (triangoli con la normale in su). */
export function fillRing(out: Flat, ring: readonly Pt[], z: number): void {
  const pts = signedArea(ring) < 0 ? [...ring].reverse() : [...ring];
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const t of tris) {
    for (const k of t) {
      const [x, y] = pts[k]!;
      out.positions.push(x, z, -y);
      out.normals.push(0, 1, 0);
    }
  }
}

/**
 * Scarpata di scogli verso fuori lungo un anello: dal bordo alla quota `top` fino a `width` metri
 * fuori, `below` metri sott'acqua. Il verso di «fuori» viene dal giro dell'anello.
 */
export function apron(out: Flat, ring: readonly Pt[], width: number, top: number, below: number): void {
  const ccw = signedArea(ring) > 0;
  const closed = [...ring, ring[0]!];
  for (let i = 1; i < closed.length; i++) {
    const a = closed[i - 1]!;
    const b = closed[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // In un anello antiorario la destra del verso di giro è fuori.
    const [ox, oy] = ccw ? [uy, -ux] : [-uy, ux];
    const v = (p: Pt, w: number, z: number, s: number) => [p[0] + ox * w + ux * s, z, -(p[1] + oy * w + uy * s)];
    const ext = width / 4;
    const quad = [v(a, 0, top, -ext), v(a, width, -below, -ext), v(b, width, -below, ext), v(b, 0, top, ext)];
    const slope = width / (top + below);
    const n = [ox, slope, -oy];
    const l = Math.hypot(n[0]!, n[1]!, n[2]!);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.positions.push(...quad[k]!);
      out.normals.push(n[0]! / l, n[1]! / l, n[2]! / l);
    }
  }
}

/** Il punto è nel poligono (contorno e buchi, regola pari-dispari). */
export function insideAny(p: Pt, rings: readonly (readonly Pt[])[]): boolean {
  let inside = false;
  for (const r of rings) if (insideRing(p, r)) inside = !inside;
  return inside;
}

/**
 * Pontili, barche e scogliere. `shore(x, y)` dice quanti metri si è in mare dalla riva (negativo a
 * terra): le barche stanno solo in acqua, lontane dalla riva.
 */
export function buildHarbour(data: HarbourData, s: HarbourStyle, shore: (x: number, y: number) => number): Harbour {
  const decks: Flat = { positions: [], normals: [] };
  const rocks: Flat = { positions: [], normals: [] };
  const piles: Pt[] = [];
  const boats: Boat[] = [];
  const p = s.pontili;
  const b = s.barche;
  data.pontili.forEach((line, li) => {
    ribbon(decks, line, p.largo, p.alto);
    for (const st of stations(line, p.paliOgni)) {
      if (shore(st.x, st.y) <= 0) continue;
      for (const side of [1, -1]) piles.push([st.x - st.uy * (p.largo / 2) * side, st.y + st.ux * (p.largo / 2) * side]);
    }
    stations(line, b.ogni).forEach((st, si) => {
      for (const side of [1, -1]) {
        const r = patchHash(li * 977 + si, side > 0 ? 3 : 5);
        if (r >= b.piene) continue;
        const length = between(b.lunghe, patchHash(si * 13 + side, li * 7 + 1));
        // La barca sta di traverso al pontile, con la poppa al pontile e la prua verso l'acqua.
        const off = p.largo / 2 + length / 2 + b.stacco;
        const x = st.x - st.uy * off * side;
        const y = st.y + st.ux * off * side;
        if (shore(x, y) < b.daRiva || shore(st.x, st.y) <= 0) continue;
        boats.push({ x, y, angle: Math.atan2(st.ux * side, -st.uy * side), length, hull: Math.floor(patchHash(li, si * 2 + side) * b.scafi.length) % b.scafi.length });
      }
    });
  });
  // Le aree dei pontili sono piattaforme: si riempiono.
  for (const ring of data.pontiliAree) fillRing(decks, ring, p.alto);
  const f = s.frangiflutti;
  for (const line of data.frangiflutti) mound(rocks, line, f.largo, f.alto, f.sotto);
  // Le aree dei frangiflutti: cima piena e scogli in pendio solo verso fuori.
  for (const ring of data.frangifluttiAree) {
    fillRing(rocks, ring, f.alto);
    apron(rocks, ring, f.largo / 2, f.alto, f.sotto);
  }
  return { decks, piles, boats, rocks };
}

/** I pali delle cozze di un riquadro: x, y per palo. */
export interface PoleTile {
  key: string;
  bounds: Bounds;
  poles: Float32Array;
  /** Le corde dei filari, con i galleggianti: centro x, y, verso (radianti dall'est), lunghezza. */
  rows: Float32Array;
}

/**
 * Pali delle cozze a campi quadrati: un campo sì e uno no (a caso fisso), dentro ogni campo filari
 * paralleli con l'orientamento del campo. Solo dentro l'anello del Mar Piccolo, a `daRiva` metri
 * almeno dalla riva.
 */
export function musselPoles(s: HarbourStyle['cozze'], shore: (x: number, y: number) => number): PoleTile[] {
  const ring = s.anello.map(([x, y]) => [x!, y!] as Pt);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of ring) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const tiles = new Map<string, { poles: number[]; rows: number[] }>();
  const tileOf = (x: number, y: number) => {
    const key = `${Math.floor(x / s.riquadro)}:${Math.floor(y / s.riquadro)}`;
    let t = tiles.get(key);
    if (!t) tiles.set(key, (t = { poles: [], rows: [] }));
    return t;
  };
  for (let fi = Math.floor(x0 / s.campo); fi * s.campo < x1; fi++) {
    for (let fj = Math.floor(y0 / s.campo); fj * s.campo < y1; fj++) {
      const cx = (fi + 0.5) * s.campo;
      const cy = (fj + 0.5) * s.campo;
      if (patchHash(fi * 3 + 1, fj * 5 + 2) >= s.pieni) continue;
      if (!insideRing([cx, cy], ring) || shore(cx, cy) < s.daRiva) continue;
      // Un verso fisso per campo, est-ovest o nord-sud.
      const angle = patchHash(fj, fi) < 0.5 ? 0 : Math.PI / 2;
      const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
      const reach = s.campo / 2 - s.filariOgni;
      for (let v = -reach; v <= reach; v += s.filariOgni) {
        // Un filare intero o niente: entrambe le teste lontane dalla riva.
        const rx = cx - v * sa;
        const ry = cy + v * ca;
        if (shore(rx - reach * ca, ry - reach * sa) < s.daRiva || shore(rx + reach * ca, ry + reach * sa) < s.daRiva) continue;
        tileOf(rx, ry).rows.push(rx, ry, angle, 2 * reach);
        for (let u = -reach; u <= reach; u += s.paliOgni) {
          const x = rx + u * ca;
          const y = ry + u * sa;
          tileOf(x, y).poles.push(x, y);
        }
      }
    }
  }
  return [...tiles.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const [tx, ty] = key.split(':').map(Number) as [number, number];
      const bounds: Bounds = [tx * s.riquadro, ty * s.riquadro, (tx + 1) * s.riquadro, (ty + 1) * s.riquadro];
      return { key, bounds, poles: new Float32Array(list.poles), rows: new Float32Array(list.rows) };
    });
}
