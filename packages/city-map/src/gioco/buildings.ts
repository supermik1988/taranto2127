/**
 * Gli edifici della città nuova (C4c): ogni sagoma vera (C4a, `edifici.json`) riceve un aspetto
 * secondo la sua zona (`stile-citta.json`, regole scritte da CATALOGO.md) e diventa geometria,
 * raccolta a riquadri (lato in `riquadro`, oggi 2 km). Qui solo numeri: niente three.js tranne la triangolazione dei tetti.
 * Tutto è ripetibile: il caso viene dall'id dell'edificio.
 */
import * as THREE from 'three';
import { patchHash } from './crops.js';
import type { Pt } from './sea.js';

/** Un edificio come lo scrive C4a. */
export interface BuildingData {
  id: number;
  t: string;
  h?: number;
  m?: string;
  a: Pt[][];
}

export type StyleName = 'tamburi' | 'borgo' | 'vecchia' | 'paolo6' | 'densi' | 'periferia' | 'paese' | 'campagna';

interface ZoneStyle {
  piani: number[];
  facciata: string;
  nastriDa?: number;
  coppi: number;
  coppiFinoA?: number;
  coppiSopraM2?: number;
  cortiSopraM2?: number;
  pareti: string[];
  moderni?: { sopraPiani: number; pareti: string[] };
}

/** Le regole di `packages/content/geo/stile-citta.json` che servono agli edifici. */
export interface CityStyle {
  riquadro: number;
  piano: number;
  pianoOttocento: number;
  parapetto: number;
  pendenzaCoppi: number;
  zone: { quartieri: Record<string, string>; luoghi: Record<string, string>; raggi: Record<string, number> };
  stili: Record<string, ZoneStyle>;
  tipi: { capannoni: string[]; bassi: string[]; pubblici: string[] };
  colori: { tetti: string[]; coppi: string[]; capannoni: string[]; pareteCapannone: string[] };
  facciate: { pianoTerraNegozi: string[] };
  tetti: { cisterneOgniM2: number; cisterneMassimo: number; cisterneDa: number };
  corti: { rientro: number; latoMinimo: number; pienezza: number };
  misure: BuildingMeasures;
}

/** Misure stimate degli edifici (`stile-citta.json`, `misure`). */
export interface BuildingMeasures {
  capannoniGrandiSopraM2: number;
  pianiCapannoniGrandi: number[];
  pianiCapannoniPiccoli: number[];
  capannoneStimaMinima: number;
  pianiPubblici: number[];
  unPianoSottoM2: number;
  duePianiSottoM2: number;
  pocoAltiSottoM2: number;
  altezzaMinima: number;
  sopraUltimoPiano: number;
  piedeSottoTerra: number;
  variaColore: number[];
  padiglioneSePieno: number;
  corteMinimaM2: number;
  verticiPiuVicini: number;
  cisterna: { lato: number; alta: number; sparse: number };
}

export interface Place {
  nome: string;
  tipo: string;
  x: number;
  y: number;
}

/** Dove stanno le zone: i quartieri del plastico e i centri abitati (C4c, `aree.json`). */
export interface ZoneMap {
  quarters: Record<string, Pt[]>;
  places: Place[];
  /** Aree industriali: lì gli edifici sono capannoni (non le chiese). */
  industrial: Pt[][];
}

/** Come si disegnano le facciate (lo shader legge questo numero). */
export const FACADE = { plain: 0, bands: 1, palazzo: 2, shed: 3 } as const;
/** Che cosa è ogni triangolo (lo shader legge questo numero). */
export const PART = { wall: 0, roof: 1, parapet: 2, tiles: 3, shedRoof: 4, tank: 5 } as const;

export interface Look {
  style: StyleName;
  shed: boolean;
  /** Altezza del corpo, in metri, e altezza di un piano. */
  height: number;
  floor: number;
  facade: number;
  wall: string;
  roof: string;
  tiles: boolean;
  /** Isolato a corte da costruire (solo se i dati non hanno già i cortili). */
  court: boolean;
  shops: boolean;
}

/** Caso ripetibile per edificio: un numero tra 0 e 1 per ogni `salt`. */
export const rand = (id: number, salt: number): number => patchHash(id, salt * 7919 + 13);
const pick = <T>(list: readonly T[], id: number, salt: number): T => list[Math.floor(rand(id, salt) * list.length) % list.length]!;

export function signedArea(ring: readonly Pt[]): number {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j]![0] + ring[i]![0]) * (ring[i]![1] - ring[j]![1]);
  return s / 2;
}

/** Riquadro esterno di ogni anello, calcolato una volta: scarta subito i punti lontani. */
const boxes = new WeakMap<readonly Pt[], [number, number, number, number]>();
function boxOf(ring: readonly Pt[]): [number, number, number, number] {
  let b = boxes.get(ring);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of ring) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
    boxes.set(ring, b);
  }
  return b;
}

export function insideRing([x, y]: Pt, ring: readonly Pt[]): boolean {
  const b = boxOf(ring);
  if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
  let ok = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}

/** La zona di un punto: quartiere del plastico, poi il centro abitato più vicino entro il suo raggio. */
export function zoneOf(p: Pt, zones: ZoneMap, s: CityStyle): StyleName {
  for (const [name, ring] of Object.entries(zones.quarters)) {
    const style = s.zone.quartieri[name];
    if (style && insideRing(p, ring)) return style as StyleName;
  }
  let best: StyleName = 'campagna';
  let nearest = Infinity;
  for (const place of zones.places) {
    const r = s.zone.raggi[place.tipo];
    const style = s.zone.luoghi[place.nome];
    if (r === undefined || style === undefined) continue;
    const d = Math.hypot(place.x - p[0], place.y - p[1]) / r;
    if (d < 1 && d < nearest) {
      nearest = d;
      best = style as StyleName;
    }
  }
  return best;
}

/** Il centro dei vertici di un anello. */
export function center(ring: readonly Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const [a, b] of ring) {
    x += a;
    y += b;
  }
  return [x / ring.length, y / ring.length];
}

/** L'aspetto di un edificio: altezza, colori, facciata, tetto. */
export function lookOf(b: BuildingData, zones: ZoneMap, s: CityStyle): Look {
  const outer = b.a[0]!;
  const c = center(outer);
  const area = Math.abs(signedArea(outer));
  const style = zoneOf(c, zones, s);
  const z = s.stili[style]!;
  const industrial = zones.industrial.some((ring) => insideRing(c, ring));
  // L'altezza vera (censimento o OpenStreetMap) vince sempre; la stima per tipo dell'analista no.
  const measured = b.h !== undefined && b.m !== undefined && b.m !== 't';
  const k = s.misure;
  const between = (r: number[], salt: number) => r[0]! + rand(b.id, salt) * (r[1]! - r[0]!);
  if (s.tipi.capannoni.includes(b.t) || (industrial && b.t !== 'chiesa')) {
    const floors = between(area > k.capannoniGrandiSopraM2 ? k.pianiCapannoniGrandi : k.pianiCapannoniPiccoli, 1);
    const roof = pick(s.colori.capannoni, b.id, 3);
    return {
      style,
      shed: true,
      height: measured ? b.h! : b.h !== undefined ? Math.max(b.h, floors * s.piano * k.capannoneStimaMinima) : floors * s.piano,
      floor: s.piano,
      facade: FACADE.shed,
      wall: pick(s.colori.pareteCapannone, b.id, 2),
      roof,
      tiles: false,
      court: false,
      shops: false,
    };
  }
  const [lo, hi] = [z.piani[0]!, z.piani[1]!];
  let floors: number;
  if (s.tipi.pubblici.includes(b.t)) floors = k.pianiPubblici[0]! + Math.floor(rand(b.id, 1) * (k.pianiPubblici[1]! - k.pianiPubblici[0]! + 1));
  else if (s.tipi.bassi.includes(b.t) || b.t === 'casa') floors = 1 + Math.floor(rand(b.id, 1) * Math.min(3, lo));
  else if (area < k.duePianiSottoM2) floors = 1 + Math.floor(rand(b.id, 1) * 2);
  else if (area < k.pocoAltiSottoM2) floors = 1 + Math.floor(rand(b.id, 1) * Math.min(3, hi));
  else floors = lo + Math.floor(rand(b.id, 1) * (hi - lo + 1));
  if (area < k.unPianoSottoM2) floors = 1;
  let height = measured ? Math.max(k.altezzaMinima, b.h!) : floors * s.piano + k.sopraUltimoPiano;
  floors = Math.max(1, Math.round(height / s.piano));
  let walls = z.pareti;
  let facade: number = z.facciata === 'nastri' && floors >= (z.nastriDa ?? 99) ? FACADE.bands : FACADE.plain;
  let floor = s.piano;
  let tiles = false;
  let court = false;
  if (z.facciata === 'ottocento') {
    if (floors <= (z.moderni?.sopraPiani ?? 99) || s.tipi.pubblici.includes(b.t)) {
      facade = FACADE.palazzo;
      floor = s.pianoOttocento;
      if (!measured) height = Math.min(Math.max(height, 3 * floor), 6 * floor);
      tiles = area > (z.coppiSopraM2 ?? Infinity) && rand(b.id, 4) < z.coppi;
      court = area > (z.cortiSopraM2 ?? Infinity);
    } else {
      walls = z.moderni!.pareti;
      facade = FACADE.bands;
    }
  } else {
    tiles = floors <= (z.coppiFinoA ?? 99) && rand(b.id, 4) < z.coppi;
    court = area > (z.cortiSopraM2 ?? Infinity);
  }
  return {
    style,
    shed: false,
    height,
    floor,
    facade,
    wall: pick(walls, b.id, 2),
    roof: tiles ? pick(s.colori.coppi, b.id, 3) : pick(s.colori.tetti, b.id, 3),
    tiles,
    court,
    shops: s.facciate.pianoTerraNegozi.includes(style) && floors >= 3,
  };
}

// ---------- Forme ----------

const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Inviluppo convesso, antiorario. */
export function convexHull(points: readonly Pt[]): Pt[] {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo: Pt[] = [];
  const hi: Pt[] = [];
  for (const q of s) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = s.length - 1; i >= 0; i--) {
    const q = s[i]!;
    while (hi.length >= 2 && cross(hi[hi.length - 2]!, hi[hi.length - 1]!, q) <= 0) hi.pop();
    hi.push(q);
  }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

/** Il rettangolo orientato più piccolo che contiene un poligono convesso: centro, assi e semilati. */
export function orientedBox(hull: readonly Pt[]): { c: Pt; u: Pt; v: Pt; hu: number; hv: number } {
  let best = { c: [0, 0] as Pt, u: [1, 0] as Pt, v: [0, 1] as Pt, hu: 0, hv: 0, area: Infinity };
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const u: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const v: Pt = [-u[1], u[0]];
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of hull) {
      const pu = p[0] * u[0] + p[1] * u[1];
      const pv = p[0] * v[0] + p[1] * v[1];
      [u0, u1, v0, v1] = [Math.min(u0, pu), Math.max(u1, pu), Math.min(v0, pv), Math.max(v1, pv)];
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area) {
      const cu = (u0 + u1) / 2;
      const cv = (v0 + v1) / 2;
      best = { c: [u[0] * cu + v[0] * cv, u[1] * cu + v[1] * cv], u, v, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2, area };
    }
  }
  return best;
}

/** Rientro di un poligono convesso antiorario di `d` metri; null se sparisce. */
export function inset(p: readonly Pt[], d: number, minArea: number): Pt[] | null {
  const n = p.length;
  const out: Pt[] = [];
  const line = (i: number) => {
    const a = p[i]!;
    const b = p[(i + 1) % n]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    return { x: a[0] + nx * d, y: a[1] + ny * d, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l };
  };
  for (let i = 0; i < n; i++) {
    const A = line((i - 1 + n) % n);
    const B = line(i);
    const den = A.dx * B.dy - A.dy * B.dx;
    if (Math.abs(den) < 1e-6) {
      out.push([B.x, B.y]);
      continue;
    }
    const t = ((B.x - A.x) * B.dy - (B.y - A.y) * B.dx) / den;
    out.push([A.x + A.dx * t, A.y + A.dy * t]);
  }
  return signedArea(out) > minArea ? out : null;
}

/** Toglie i vertici più vicini di `min` metri al precedente. */
function thin(p: readonly Pt[], min: number): Pt[] {
  const out: Pt[] = [];
  for (const q of p) {
    const l = out[out.length - 1];
    if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= min) out.push(q);
  }
  while (out.length > 3 && Math.hypot(out[0]![0] - out[out.length - 1]![0], out[0]![1] - out[out.length - 1]![1]) < min) out.pop();
  return out;
}

/** Isolato a corte da costruire: contorno (inviluppo) e corte (rientro), se la sagoma è quasi convessa e larga. */
export function synthesizedCourt(outer: readonly Pt[], s: CityStyle): { outer: Pt[]; court: Pt[] } | null {
  const hull = thin(convexHull(outer), s.misure.verticiPiuVicini);
  if (hull.length < 3) return null;
  if (Math.abs(signedArea(outer)) / signedArea(hull) < s.corti.pienezza) return null;
  const box = orientedBox(hull);
  if (Math.min(box.hu, box.hv) * 2 <= s.corti.latoMinimo) return null;
  const court = inset(hull, s.corti.rientro, s.misure.corteMinimaM2);
  return court ? { outer: hull, court } : null;
}

// ---------- Geometria ----------

/** Numeri a 32 bit che crescono raddoppiando: molto più svelti di una lista JavaScript. */
export class Floats {
  private data = new Float32Array(1024);
  length = 0;
  push(...v: number[]): void {
    this.reserve(v.length);
    for (const x of v) this.data[this.length++] = x;
  }
  push3(a: number, b: number, c: number): void {
    if (this.length + 3 > this.data.length) this.reserve(3);
    const d = this.data;
    d[this.length] = a;
    d[this.length + 1] = b;
    d[this.length + 2] = c;
    this.length += 3;
  }
  push4(a: number, b: number, c: number, e: number): void {
    if (this.length + 4 > this.data.length) this.reserve(4);
    const d = this.data;
    d[this.length] = a;
    d[this.length + 1] = b;
    d[this.length + 2] = c;
    d[this.length + 3] = e;
    this.length += 4;
  }
  private reserve(n: number): void {
    if (this.length + n <= this.data.length) return;
    let size = this.data.length * 2;
    while (size < this.length + n) size *= 2;
    const next = new Float32Array(size);
    next.set(this.data.subarray(0, this.length));
    this.data = next;
  }
  /** I numeri scritti, senza copia. */
  view(): Float32Array<ArrayBuffer> {
    return this.data.subarray(0, this.length) as Float32Array<ArrayBuffer>;
  }
  /** I numeri scritti, in un array nuovo della misura giusta: il buffer raddoppiato si può buttare. */
  copy(): Float32Array<ArrayBuffer> {
    return this.data.slice(0, this.length);
  }
}

/** Le liste di un riquadro, pronte per una BufferGeometry. */
export interface TileBuffers {
  positions: Floats;
  normals: Floats;
  colors: Floats;
  /** u lungo la parete, v in altezza dalla base, cima del corpo, altezza del piano (metri). */
  facade: Floats;
  /** parte (PART), stile della facciata (FACADE), caso dell'edificio, negozi al piano terra (0 o 1). */
  info: Floats;
}

const newBuffers = (): TileBuffers => ({ positions: new Floats(), normals: new Floats(), colors: new Floats(), facade: new Floats(), info: new Floats() });

/** Colore sRGB → lineare, come vuole three con i colori dei vertici. */
export function linearRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}

interface Ctx {
  out: TileBuffers;
  color: [number, number, number];
  info: [number, number, number, number];
  top: number;
  floor: number;
  /** Quanto le pareti scendono sotto la base, per non lasciare fessure sui pendii. */
  foot: number;
}

function vertex(c: Ctx, x: number, h: number, y: number, n: readonly number[], u: number, v: number): void {
  const o = c.out;
  o.positions.push3(x, h, -y);
  o.normals.push3(n[0]!, n[1]!, n[2]!);
  o.colors.push3(c.color[0], c.color[1], c.color[2]);
  o.facade.push4(u, v, c.top, c.floor);
  o.info.push4(c.info[0], c.info[1], c.info[2], c.info[3]);
}

/** Pareti di un anello: antiorario guarda fuori, orario guarda una corte. Partono `foot` metri sotto la base. */
function walls(c: Ctx, ring: readonly Pt[], base: number, top: number): void {
  let u = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[(i + 1) % ring.length]!;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    const n = [dy / len, 0, dx / len]; // fuori dall'anello antiorario, in three (z = −y)
    const h = top - base;
    const low = base - c.foot;
    vertex(c, x1, low, y1, n, u, -c.foot);
    vertex(c, x2, low, y2, n, u + len, -c.foot);
    vertex(c, x2, top, y2, n, u + len, h);
    vertex(c, x1, low, y1, n, u, -c.foot);
    vertex(c, x2, top, y2, n, u + len, h);
    vertex(c, x1, top, y1, n, u, h);
    u += len;
  }
}

/** Faccia interna del parapetto sui tetti piani: le pareti salgono oltre il tetto, questa chiude dentro. */
function parapet(c: Ctx, ring: readonly Pt[], roof: number, top: number): void {
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.01) continue;
    const n = [-(y2 - y1) / len, 0, -(x2 - x1) / len];
    for (const [x, y, h] of [
      [x2, y2, roof],
      [x1, y1, roof],
      [x1, y1, top],
      [x2, y2, roof],
      [x1, y1, top],
      [x2, y2, top],
    ] as const)
      vertex(c, x, h, y, n, x, y);
  }
}

/** Triangolo di tetto rivolto in alto. */
function roofTriangle(c: Ctx, a: [number, number, number], b: [number, number, number], d: [number, number, number]): void {
  const ux = b[0] - a[0];
  const uy = b[2] - a[2];
  const uz = -(b[1] - a[1]);
  const vx = d[0] - a[0];
  const vy = d[2] - a[2];
  const vz = -(d[1] - a[1]);
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const order = ny >= 0 ? [a, b, d] : [a, d, b];
  if (ny < 0) [nx, ny, nz] = [-nx, -ny, -nz];
  const l = Math.hypot(nx, ny, nz) || 1;
  for (const p of order) vertex(c, p[0], p[2], p[1], [nx / l, ny / l, nz / l], p[0], p[1]);
}

/** Tetto piano con i cortili, triangolato. */
function flatRoof(c: Ctx, outer: readonly Pt[], holes: readonly Pt[][], h: number): void {
  const all = [...outer, ...holes.flat()];
  const triangles = THREE.ShapeUtils.triangulateShape(
    outer.map(([x, y]) => new THREE.Vector2(x, y)),
    holes.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y))),
  );
  for (const [i, j, k] of triangles) {
    const [a, b, d] = [all[i!]!, all[j!]!, all[k!]!];
    roofTriangle(c, [a[0], a[1], h], [b[0], b[1], h], [d[0], d[1], h]);
  }
}

/** Tetto a padiglione di coppi sul rettangolo orientato: due falde lunghe, due corte. */
function hipRoof(c: Ctx, box: ReturnType<typeof orientedBox>, eaves: number, slope: number): void {
  const [ux, uy] = box.u;
  const [vx, vy] = box.v;
  const long = box.hu >= box.hv;
  const half = Math.min(box.hu, box.hv);
  const ridge = Math.max(0, (long ? box.hu : box.hv) - half);
  const at = (su: number, sv: number): [number, number] => [box.c[0] + ux * su + vx * sv, box.c[1] + uy * su + vy * sv];
  const corners = [at(-box.hu, -box.hv), at(box.hu, -box.hv), at(box.hu, box.hv), at(-box.hu, box.hv)];
  const peak = eaves + half * slope;
  const r1 = long ? at(-ridge, 0) : at(0, -ridge);
  const r2 = long ? at(ridge, 0) : at(0, ridge);
  const P = (p: [number, number], h: number): [number, number, number] => [p[0], p[1], h];
  const [A, B, C, D] = corners.map((p) => P(p, eaves)) as [number, number, number][];
  const R1 = P(r1, peak);
  const R2 = P(r2, peak);
  if (long) {
    roofTriangle(c, A!, B!, R2);
    roofTriangle(c, A!, R2, R1);
    roofTriangle(c, C!, D!, R1);
    roofTriangle(c, C!, R1, R2);
    roofTriangle(c, B!, C!, R2);
    roofTriangle(c, D!, A!, R1);
  } else {
    roofTriangle(c, B!, C!, R2);
    roofTriangle(c, B!, R2, R1);
    roofTriangle(c, D!, A!, R1);
    roofTriangle(c, D!, R1, R2);
    roofTriangle(c, A!, B!, R1);
    roofTriangle(c, C!, D!, R2);
  }
}

/** Una scatola in cima al tetto (cisterna o torretta): quattro lati e il coperchio. */
function box(c: Ctx, x: number, y: number, h: number, size: number, tall: number): void {
  const s = size / 2;
  const ring: Pt[] = [
    [x - s, y - s],
    [x + s, y - s],
    [x + s, y + s],
    [x - s, y + s],
  ];
  walls(c, ring, h + c.foot, h + tall);
  roofTriangle(c, [x - s, y - s, h + tall], [x + s, y - s, h + tall], [x + s, y + s, h + tall]);
  roofTriangle(c, [x - s, y - s, h + tall], [x + s, y + s, h + tall], [x - s, y + s, h + tall]);
}

export interface BuildInput {
  buildings: readonly BuildingData[];
  zones: ZoneMap;
  style: CityStyle;
  /** Quota del terreno (o dell'acqua) in un punto. */
  heightAt: (x: number, y: number) => number;
  /** Edifici che non si disegnano qui (i luoghi simbolo, rifatti a parte). */
  skip?: ReadonlySet<number>;
  /** Colori in più per i tetti delle cisterne. */
  tankColor: string;
}

export interface Tile {
  key: string;
  /** Centro del riquadro, in metri. */
  x: number;
  y: number;
  buffers: TileBuffers;
  buildings: number;
}

/** Rettangolo in metri: ovest, sud, est, nord. */
export type Bounds = [number, number, number, number];

/** Distanza di un punto da un rettangolo (zero dentro). */
export function boundsDistance(b: Bounds, x: number, y: number): number {
  return Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - y, y - b[3]));
}

/** Gli edifici di un riquadro, prima di costruirne la geometria. */
export interface TileGroup {
  key: string;
  /** Centro del riquadro, in metri. */
  x: number;
  y: number;
  /** Il rettangolo che contiene davvero le sagome: gli edifici grandi escono dal riquadro. */
  bounds: Bounds;
  items: BuildingData[];
}

/** Divide gli edifici per riquadro (quello del primo vertice): veloce, la geometria si fa dopo. */
export function groupBuildings(buildings: readonly BuildingData[], side: number, skip?: ReadonlySet<number>): TileGroup[] {
  const groups = new Map<string, TileGroup>();
  for (const b of buildings) {
    if (skip?.has(b.id)) continue;
    const outer = b.a[0];
    if (!outer || outer.length < 3) continue;
    const tx = Math.floor(outer[0]![0] / side);
    const ty = Math.floor(outer[0]![1] / side);
    const key = `${tx}:${ty}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, x: (tx + 0.5) * side, y: (ty + 0.5) * side, bounds: [Infinity, Infinity, -Infinity, -Infinity], items: [] };
      groups.set(key, g);
    }
    g.items.push(b);
    const r = boxOf(outer);
    g.bounds = [Math.min(g.bounds[0], r[0]), Math.min(g.bounds[1], r[1]), Math.max(g.bounds[2], r[2]), Math.max(g.bounds[3], r[3])];
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** La geometria degli edifici di un riquadro. */
export function buildTile(group: TileGroup, input: Omit<BuildInput, 'buildings' | 'skip'>): Tile {
  const out = newBuffers();
  const tank = linearRgb(input.tankColor);
  for (const b of group.items) addBuilding(b, out, input, tank);
  return { key: group.key, x: group.x, y: group.y, buffers: out, buildings: group.items.length };
}

/**
 * Costruzione di un riquadro a pezzi: ogni chiamata di `step` aggiunge edifici finché non scade il
 * tempo, così nessuna immagine resta ferma a lungo.
 */
export class TileBuilder {
  private next = 0;
  private readonly out = newBuffers();
  private readonly tank: [number, number, number];

  constructor(
    readonly group: TileGroup,
    private readonly input: Omit<BuildInput, 'buildings' | 'skip'>,
  ) {
    this.tank = linearRgb(input.tankColor);
  }

  /** Aggiunge edifici fino all'istante `deadline` (performance.now()); vero quando il riquadro è finito. */
  step(deadline: number, now: () => number): boolean {
    const items = this.group.items;
    while (this.next < items.length) {
      addBuilding(items[this.next++]!, this.out, this.input, this.tank);
      if ((this.next & 7) === 0 && now() > deadline) break;
    }
    return this.next >= items.length;
  }

  result(): Tile {
    return { key: this.group.key, x: this.group.x, y: this.group.y, buffers: this.out, buildings: this.group.items.length };
  }
}

/** Tutti gli edifici, a riquadri. */
export function buildTiles(input: BuildInput): Tile[] {
  return groupBuildings(input.buildings, input.style.riquadro, input.skip).map((g) => buildTile(g, input));
}

function addBuilding(b: BuildingData, out: TileBuffers, input: Omit<BuildInput, 'buildings' | 'skip'>, tank: [number, number, number]): void {
  const { style: s, zones, heightAt } = input;
  const outer = b.a[0]!;
  const look = lookOf(b, zones, s);
  let base = Infinity;
  for (const [x, y] of outer) base = Math.min(base, heightAt(x, y));
  const top = base + look.height;
  const k = s.misure;
  const seed = rand(b.id, 11);
  const vary = k.variaColore[0]! + rand(b.id, 7) * (k.variaColore[1]! - k.variaColore[0]!);
  const wall = linearRgb(look.wall).map((v) => v * vary) as [number, number, number];
  const c: Ctx = { out, color: wall, info: [PART.wall, look.facade, seed, look.shops ? 1 : 0], top: look.height, floor: look.floor, foot: k.piedeSottoTerra };

  let shellOuter: readonly Pt[] = outer;
  let holes: Pt[][] = b.a.slice(1);
  if (look.court && holes.length === 0) {
    const made = synthesizedCourt(outer, s);
    if (made) {
      shellOuter = made.outer;
      holes = [[...made.court].reverse()];
    }
  }
  // Coppi solo dove il tetto a padiglione ci sta: sagoma senza cortili e quasi rettangolare.
  // Altrimenti il tetto è piano, con il suo colore e il parapetto.
  let hip: ReturnType<typeof orientedBox> | null = null;
  if (look.tiles && holes.length === 0) {
    const bx = orientedBox(convexHull(shellOuter));
    if (Math.abs(signedArea(shellOuter)) / (4 * bx.hu * bx.hv) > k.padiglioneSePieno) hip = bx;
  }
  const roof = linearRgb(look.tiles && !hip ? pick(s.colori.tetti, b.id, 3) : look.roof).map((v) => v * vary) as [number, number, number];
  const flat = !hip && !look.shed;
  const parapetTop = flat ? top + s.parapetto : top;
  walls(c, shellOuter, base, parapetTop);
  for (const h of holes) walls(c, h, base, parapetTop);
  // Tetto.
  c.color = roof;
  if (look.shed) {
    c.info = [PART.shedRoof, look.facade, seed, 0];
    flatRoof(c, shellOuter, holes, top);
    return;
  }
  if (hip) {
    c.info = [PART.tiles, look.facade, seed, 0];
    hipRoof(c, hip, top, s.pendenzaCoppi);
    return;
  }
  const area = Math.abs(signedArea(shellOuter));
  c.info = [PART.roof, look.facade, seed, 0];
  flatRoof(c, shellOuter, holes, top);
  c.info = [PART.parapet, look.facade, seed, 0];
  parapet(c, shellOuter, top, parapetTop);
  for (const h of holes) parapet(c, h, top, parapetTop);
  // Cisterne sui tetti piani: più il tetto è grande, più ce ne sono.
  const floors = look.height / s.piano;
  if (floors >= s.tetti.cisterneDa) {
    const n = Math.min(s.tetti.cisterneMassimo, Math.floor(area / s.tetti.cisterneOgniM2));
    const hull = convexHull(shellOuter);
    const bx = orientedBox(hull);
    c.color = tank;
    c.info = [PART.tank, look.facade, seed, 0];
    for (let i = 0; i < n; i++) {
      const su = (rand(b.id, 20 + i) - 0.5) * k.cisterna.sparse * bx.hu;
      const sv = (rand(b.id, 40 + i) - 0.5) * k.cisterna.sparse * bx.hv;
      const x = bx.c[0] + bx.u[0] * su + bx.v[0] * sv;
      const y = bx.c[1] + bx.u[1] * su + bx.v[1] * sv;
      if (!insideRing([x, y], shellOuter) || holes.some((h) => insideRing([x, y], h))) continue;
      box(c, x, y, top, k.cisterna.lato, k.cisterna.alta);
    }
  }
}
