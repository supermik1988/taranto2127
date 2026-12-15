/**
 * Le auto della città nuova (C4d): parcheggiate ai bordi delle vie di quartiere, e in movimento
 * sulle vie più grandi. Qui solo numeri: la geometria di three.js la fa `car-mesh.ts`. Tutto a
 * regole fisse dal punto: stesse auto negli stessi posti a ogni apertura; quelle che corrono
 * dipendono solo dal tempo passato.
 * Coordinate: x verso est e y verso nord, in metri dal centro del plastico.
 */
import type { Bounds } from './buildings.js';
import { patchHash } from './crops.js';
import { RoadIndex } from './road-index.js';
import type { RoadData, RoadStyle } from './roads.js';
import type { Pt } from './sea.js';

/** Le regole di `stile-citta.json` per le auto. */
export interface CarStyle {
  /** Lato dei riquadri delle auto parcheggiate, in metri. */
  riquadro: number;
  lunga: number;
  larga: number;
  /** Da lontano: quota di auto parcheggiate disegnate al limite della distanza. */
  lontane: number;
  colori: string[];
  /** Parcheggiate: classi delle vie, un posto ogni `posto` metri per lato, quota di posti pieni, niente vicino agli incroci. */
  parcheggi: { classi: number[]; posto: number; pieni: number; margine: number; dalBordo: number; lontanoDaIncroci: number };
  /**
   * In movimento: classi (mai quelle con i parcheggi), metri tra un'auto e l'altra per corsia,
   * posto della corsia (frazione della larghezza dall'asse), velocità in metri al secondo per classe.
   */
  traffico: { classi: number[]; ogni: number; corsia: number; velocita: number[] };
}

/** Auto parcheggiate di un riquadro: x, y, verso, colore, classe della via. */
export interface CarTile {
  key: string;
  bounds: Bounds;
  cars: Float32Array;
}

/** Una via con il traffico: la linea, le lunghezze progressive, la corsia e le auto. */
export interface Lane {
  line: Pt[];
  /** Metri dall'inizio di ogni vertice. */
  at: Float64Array;
  length: number;
  /** Distanza della corsia dall'asse, a destra del verso di marcia. */
  offset: number;
  speed: number;
  /** Posizione di partenza (metri) e colore di ogni auto. */
  starts: number[];
  colors: number[];
  /** Rettangolo della via, per accenderla solo vicino alla telecamera. */
  bounds: Bounds;
  /** Classe della via: le maggiori stanno un poco più in alto. */
  roadClass: number;
}

const lengthsOf = (line: readonly Pt[]): Float64Array => {
  const at = new Float64Array(line.length);
  for (let i = 1; i < line.length; i++) at[i] = at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]);
  return at;
};

/** Punto e verso su una linea (riusabile: le funzioni che lo ricevono lo riempiono). */
export interface Spot {
  x: number;
  y: number;
  ux: number;
  uy: number;
}

/** Il punto a `s` metri dall'inizio della linea, con il verso (scritto in `out`, se c'è). */
export function pointAt(line: readonly Pt[], at: Float64Array, s: number, out: Spot = { x: 0, y: 0, ux: 0, uy: 0 }): Spot {
  // Ricerca binaria del tratto.
  let lo = 0;
  let hi = line.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at[mid]! <= s) lo = mid;
    else hi = mid;
  }
  const a = line[lo]!;
  const b = line[hi]!;
  const len = at[hi]! - at[lo]! || 1;
  const t = Math.min(1, Math.max(0, (s - at[lo]!) / len));
  out.x = a[0] + (b[0] - a[0]) * t;
  out.y = a[1] + (b[1] - a[1]) * t;
  out.ux = (b[0] - a[0]) / len;
  out.uy = (b[1] - a[1]) / len;
  return out;
}

/**
 * Auto parcheggiate lungo il bordo delle vie di città, sui due lati, nel verso della via. Un posto
 * sì e uno no a caso fisso; niente auto vicino agli incroci (inizio e fine della via).
 */
export function parkedCars(roads: readonly RoadData[], s: CarStyle, rs: RoadStyle, urban: (x: number, y: number) => boolean): CarTile[] {
  const p = s.parcheggi;
  const tiles = new Map<string, number[]>();
  const index = new RoadIndex(roads, rs.larghezze, p.lontanoDaIncroci);
  roads.forEach((road, ri) => {
    if (!p.classi.includes(road.c) || road.p === 1) return;
    const mid = road.l[Math.floor(road.l.length / 2)]!;
    if (!urban(mid[0], mid[1])) return;
    const at = lengthsOf(road.l);
    const total = at[at.length - 1]!;
    const offset = (rs.larghezze[road.c] ?? 0) / 2 - s.larga / 2 - p.dalBordo;
    let k = 0;
    for (let d = p.margine; d <= total - p.margine; d += p.posto, k++) {
      for (const side of [1, -1]) {
        if (patchHash(ri * 7 + (side > 0 ? 1 : 2), k) >= p.pieni) continue;
        const q = pointAt(road.l, at, d);
        const x = q.x + q.uy * offset * side;
        const y = q.y - q.ux * offset * side;
        // Le vie dei dati passano dritte negli incroci: niente auto sull'asfalto di un'altra via.
        if (index.onOtherRoad(x, y, ri, p.lontanoDaIncroci)) continue;
        const key = `${Math.floor(x / s.riquadro)}:${Math.floor(y / s.riquadro)}`;
        const list = tiles.get(key);
        const car = [x, y, Math.atan2(q.uy * side, q.ux * side), Math.floor(patchHash(k, ri * 3 + side) * s.colori.length) % s.colori.length, road.c];
        if (list) list.push(...car);
        else tiles.set(key, car);
      }
    }
  });
  return [...tiles.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const [tx, ty] = key.split(':').map(Number) as [number, number];
      return { key, bounds: [tx * s.riquadro, ty * s.riquadro, (tx + 1) * s.riquadro, (ty + 1) * s.riquadro] as Bounds, cars: new Float32Array(list) };
    });
}

/** Le corsie del traffico: due per via (andata e ritorno), con le auto a distanza fissa. */
export function trafficLanes(roads: readonly RoadData[], s: CarStyle, rs: RoadStyle): Lane[] {
  const t = s.traffico;
  const lanes: Lane[] = [];
  roads.forEach((road, ri) => {
    const speed = t.velocita[road.c];
    if (!t.classi.includes(road.c) || road.p === 1 || road.l.length < 2 || speed === undefined) return;
    const width = rs.larghezze[road.c] ?? 0;
    for (const dir of [1, -1]) {
      const line = dir > 0 ? road.l : [...road.l].reverse();
      const at = lengthsOf(line);
      const length = at[at.length - 1]!;
      if (length < t.ogni) continue;
      const n = Math.floor(length / t.ogni);
      const starts: number[] = [];
      const colors: number[] = [];
      for (let i = 0; i < n; i++) {
        // Distanze non tutte uguali: ogni auto si sposta un poco dal suo posto.
        starts.push((i + 0.5 * patchHash(ri * 2 + (dir > 0 ? 0 : 1), i)) * (length / n));
        colors.push(Math.floor(patchHash(i * 5 + 1, ri) * s.colori.length) % s.colori.length);
      }
      let b: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of line) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
      lanes.push({ line, at, length, offset: width * t.corsia, speed, starts, colors, bounds: b, roadClass: road.c });
    }
  });
  return lanes;
}

/** Dove sta un'auto: x, y e verso (riusabile). */
export interface CarSpot {
  x: number;
  y: number;
  angle: number;
}

const scratch: Spot = { x: 0, y: 0, ux: 0, uy: 0 };

/**
 * Dove sta l'auto `i` della corsia al tempo `time` (secondi): x, y e verso, scritti in `out` se c'è.
 * Si chiama per centinaia di auto a ogni immagine: non crea oggetti nuovi.
 */
export function carOnLane(lane: Lane, i: number, time: number, out: CarSpot = { x: 0, y: 0, angle: 0 }): CarSpot {
  const s = (((lane.starts[i]! + lane.speed * time) % lane.length) + lane.length) % lane.length;
  const q = pointAt(lane.line, lane.at, s, scratch);
  // A destra del verso di marcia.
  out.x = q.x + q.uy * lane.offset;
  out.y = q.y - q.ux * lane.offset;
  out.angle = Math.atan2(q.uy, q.ux);
  return out;
}
