/**
 * I luoghi simbolo della città nuova (C4e): Castello Aragonese, Ponte Girevole, Duomo di San
 * Cataldo, Palazzo del Governo, Concattedrale e Monumento ai Marinai. Ognuno è geometria fatta a
 * regole fisse, con posizioni e sagome da C4a (`simboli.json`, `edifici.json`) e misure in
 * `stile-citta.json` (`simboli`). Qui solo numeri: di three.js solo la triangolazione e i colori.
 *
 * Le coordinate dei calcoli sono quelle della mappa (x verso est, y verso nord, z in alto); i
 * vertici escono già nel sistema di three.js (x, z, −y). Ogni triangolo porta la normale del suo
 * verso: con il materiale a due facce la luce è giusta qualunque sia l'ordine dei vertici.
 */
import * as THREE from 'three';
import { insideRing, type BuildingData } from './buildings.js';
import type { Pt } from './sea.js';
import { quayLevel } from './waterfront.js';

/** Un luogo simbolo come lo scrive C4a (`simboli.json`). */
export interface LandmarkData {
  chiave: string;
  nome: string;
  edificio?: number;
  x: number;
  y: number;
  capi?: [Pt, Pt];
}

interface Tower {
  x: number;
  y: number;
  r: number;
}

/** Le regole di `stile-citta.json` (`simboli`). */
export interface LandmarkStyle {
  piede: number;
  castello: {
    muri: number;
    torri: Tower[];
    torriAlte: number;
    lati: number;
    cordone: { a: number; sporge: number; alto: number };
    merli: { ogni: number; largo: number; alto: number; spesso: number };
    pietra: string;
    cordoneColore: string;
    camminamento: string;
  };
  ponte: {
    classe: number;
    trave: { capi: number; mezzo: number; segmenti: number; scosta: number };
    ringhiera: { alta: number; spessa: number; montantiOgni: number };
    torrette: { lato: number; sopra: number; scosta: number; rientro: number };
    acciaio: string;
    pietra: string;
  };
  duomo: {
    facciata: Pt;
    corpo: number;
    fronte: { alto: number; spesso: number; timpano: number; entro: number };
    campanile: { lato: number; alto: number; punta: number; dalFronte: number; verso: 'destra' | 'sinistra'; appoggio: number };
    cupola: { dalFronte: number; raggio: number; tamburo: number; dentro: number; fasce: number; lati: number; lanterna: { raggio: number; da: number; alta: number; lati: number } };
    colore: string;
    tetto: string;
    cupolaColore: string;
  };
  governo: {
    corpo: number;
    cornice: number;
    fronte: [Pt, Pt];
    torri: { lato: number; sopra: number; rientro: number; dentro: number };
    belvedere: { raggio: number; davanti: number; parapetto: number; lati: number; sopraBanchina: number; rientro: number; margine: number };
    colore: string;
    corniceColore: string;
    selciato: string;
  };
  concattedrale: {
    corpo: number;
    fascia: number;
    vela: { alta: number; larga: number; spessa: number; montanti: number; traversiOgni: number; barra: number; dentro: number };
    bianco: string;
    fasciaColore: string;
  };
  marinai: {
    verso: number;
    base: { lunga: number; larga: number; alta: number };
    scosta: number;
    sfalsa: number;
    spessore: number;
    sagoma: Pt[][];
    metallo: string;
    baseColore: string;
  };
}

/** Geometria pronta per three.js: posizioni, normali e colori, tre numeri per vertice. */
export interface LandmarkBuffers {
  positions: number[];
  normals: number[];
  colors: number[];
}

type V3 = [number, number, number];

/** Raccoglie triangoli in coordinate della mappa. */
export class Kit implements LandmarkBuffers {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];
  private readonly color = new THREE.Color();

  tri(a: V3, b: V3, c: V3, color: string): void {
    // In three.js: (x, z, −y).
    const A: V3 = [a[0], a[2], -a[1]];
    const B: V3 = [b[0], b[2], -b[1]];
    const C: V3 = [c[0], c[2], -c[1]];
    const ux = B[0] - A[0];
    const uy = B[1] - A[1];
    const uz = B[2] - A[2];
    const vx = C[0] - A[0];
    const vy = C[1] - A[1];
    const vz = C[2] - A[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return; // triangolo piatto: niente
    nx /= len;
    ny /= len;
    nz /= len;
    this.color.set(color);
    for (const p of [A, B, C]) {
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(nx, ny, nz);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, color: string): void {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  /** Pareti verticali lungo un anello chiuso, da `z0` a `z1`. */
  walls(ring: readonly Pt[], z0: number, z1: number, color: string): void {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j]!;
      const [bx, by] = ring[i]!;
      this.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], color);
    }
  }

  /** Pareti verticali lungo una linea aperta, da `z0` a `z1`. */
  fence(line: readonly Pt[], z0: number, z1: number, color: string): void {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      this.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], color);
    }
  }

  /** Copertura piana di un anello con i suoi buchi, a quota `z`. */
  cap(ring: readonly Pt[], holes: readonly (readonly Pt[])[], z: number, color: string): void {
    const outer = ring.map(([x, y]) => new THREE.Vector2(x, y));
    const inner = holes.map((h) => h.map(([x, y]) => new THREE.Vector2(x, y)));
    const all = [...ring, ...holes.flat()];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, inner) as [number, number, number][]) {
      this.tri([all[a]![0], all[a]![1], z], [all[b]![0], all[b]![1], z], [all[c]![0], all[c]![1], z], color);
    }
  }

  /** Un corpo pieno: pareti esterne e dei cortili, copertura in cima. */
  prism(ring: readonly Pt[], holes: readonly (readonly Pt[])[], z0: number, z1: number, wall: string, top: string): void {
    this.walls(ring, z0, z1, wall);
    for (const h of holes) this.walls(h, z0, z1, wall);
    this.cap(ring, holes, z1, top);
  }

  /** Un parallelepipedo di `long` per `wide` metri, ruotato di `angle` (radianti, da est). */
  box(cx: number, cy: number, long: number, wide: number, angle: number, z0: number, z1: number, color: string, top = color): void {
    this.prism(rectangle(cx, cy, long, wide, angle), [], z0, z1, color, top);
  }

  /** Un cilindro con `sides` lati e il coperchio. */
  cylinder(cx: number, cy: number, r: number, z0: number, z1: number, sides: number, color: string, top = color): void {
    this.prism(circle(cx, cy, r, sides), [], z0, z1, color, top);
  }

  /** Una piramide (o un cono a `sides` lati) di base `r`, dalla quota `z0` alla punta in `z1`. */
  cone(cx: number, cy: number, r: number, z0: number, z1: number, sides: number, color: string, angle = 0): void {
    const ring = circle(cx, cy, r, sides, angle);
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      this.tri([ring[j]![0], ring[j]![1], z0], [ring[i]![0], ring[i]![1], z0], [cx, cy, z1], color);
    }
  }

  /** Mezza sfera a `rings` fasce e `sides` spicchi, poggiata sulla quota `z0`. */
  dome(cx: number, cy: number, r: number, z0: number, rings: number, sides: number, color: string): void {
    const at = (k: number, i: number): V3 => {
      const phi = (k / rings) * (Math.PI / 2);
      const theta = (i / sides) * Math.PI * 2;
      const rr = r * Math.cos(phi);
      return [cx + rr * Math.cos(theta), cy + rr * Math.sin(theta), z0 + r * Math.sin(phi)];
    };
    for (let k = 0; k < rings; k++) {
      for (let i = 0; i < sides; i++) {
        if (k === rings - 1) this.tri(at(k, i), at(k, i + 1), at(k + 1, i), color);
        else this.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), color);
      }
    }
  }

  /** Merli lungo un anello: un dente ogni `every` metri, a cavallo della linea. */
  merlons(ring: readonly Pt[], z: number, m: { ogni: number; largo: number; alto: number; spesso: number }, color: string): void {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j]!;
      const [bx, by] = ring[i]!;
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.floor(len / m.ogni);
      if (n < 1) continue;
      const angle = Math.atan2(by - ay, bx - ax);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        this.box(ax + (bx - ax) * t, ay + (by - ay) * t, Math.min(m.largo, len / n), m.spesso, angle, z, z + m.alto, color);
      }
    }
  }

  /** Merli in cerchio (le torri): un dente ogni `ogni` metri di circonferenza, girato lungo il bordo. */
  merlonRing(cx: number, cy: number, r: number, z: number, m: { ogni: number; largo: number; alto: number; spesso: number }, color: string): void {
    const n = Math.floor((2 * Math.PI * r) / m.ogni);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      this.box(cx + r * Math.cos(a), cy + r * Math.sin(a), Math.min(m.largo, (2 * Math.PI * r) / n), m.spesso, a + Math.PI / 2, z, z + m.alto, color);
    }
  }
}

/** Rettangolo centrato, lato lungo lungo `angle`. Anello antiorario. */
export function rectangle(cx: number, cy: number, long: number, wide: number, angle: number): Pt[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const l = long / 2;
  const w = wide / 2;
  return [
    [cx - l * c + w * s, cy - l * s - w * c],
    [cx + l * c + w * s, cy + l * s - w * c],
    [cx + l * c - w * s, cy + l * s + w * c],
    [cx - l * c - w * s, cy - l * s + w * c],
  ];
}

/** Poligono regolare di `sides` lati inscritto nel cerchio. Anello antiorario. */
export function circle(cx: number, cy: number, r: number, sides: number, angle = 0): Pt[] {
  const ring: Pt[] = [];
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return ring;
}

/** Centro di massa di un anello. */
export function centroid(ring: readonly Pt[]): Pt {
  let a = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xj, yj] = ring[j]!;
    const [xi, yi] = ring[i]!;
    const f = xj * yi - xi * yj;
    a += f;
    x += (xj + xi) * f;
    y += (yj + yi) * f;
  }
  if (Math.abs(a) < 1e-9) return ring[0]!;
  return [x / (3 * a), y / (3 * a)];
}

/** Il rettangolo più piccolo che contiene l'anello: centro, lato lungo e corto, verso del lato lungo. */
export function orientedBox(ring: readonly Pt[]): { cx: number; cy: number; long: number; wide: number; angle: number } {
  let best = { area: Infinity, cx: 0, cy: 0, long: 0, wide: 0, angle: 0 };
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const angle = Math.atan2(ring[i]![1] - ring[j]![1], ring[i]![0] - ring[j]![0]);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of ring) {
      const u = x * c + y * s;
      const v = -x * s + y * c;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area - 1e-6) {
      const um = (u0 + u1) / 2;
      const vm = (v0 + v1) / 2;
      const [du, dv] = [u1 - u0, v1 - v0];
      best = {
        area,
        cx: um * c - vm * s,
        cy: um * s + vm * c,
        long: Math.max(du, dv),
        wide: Math.min(du, dv),
        angle: du >= dv ? angle : angle + Math.PI / 2,
      };
    }
  }
  return { cx: best.cx, cy: best.cy, long: best.long, wide: best.wide, angle: best.angle };
}

export interface LandmarkInput {
  landmarks: readonly LandmarkData[];
  buildings: readonly BuildingData[];
  style: LandmarkStyle;
  /** Quota di ciò che si vede: terreno, o acqua a zero. */
  heightAt: (x: number, y: number) => number;
  /** Larghezze delle strade per classe e quota della strada sopra il suolo per classe (per il ponte). */
  roadWidths: readonly number[];
  roadLift: (roadClass: number) => number;
  /** La regola delle banchine (`mare.banchina`): il belvedere sul mare sta alla loro quota. */
  quay: { altaMinimo: number; sondeTerra: number[] };
  /** Gli anelli del mare (C4a), con il mare a sinistra come li legge `waterfront.ts`. */
  sea: readonly (readonly Pt[])[];
}

export interface Landmarks {
  buffers: LandmarkBuffers;
  /** Gli edifici di C4a sostituiti da un luogo simbolo: non si disegnano tra gli edifici normali. */
  replaced: Set<number>;
  /** I luoghi costruiti, per chiave: il centro e il rettangolo che li contiene. */
  built: Map<string, { x: number; y: number; bounds: [number, number, number, number] }>;
}

/** La quota più bassa del terreno sotto un anello, meno il piede: niente resta sospeso. */
function footOf(ring: readonly Pt[], heightAt: (x: number, y: number) => number, foot: number): number {
  let h = Infinity;
  for (const [x, y] of ring) h = Math.min(h, heightAt(x, y));
  const [cx, cy] = centroid(ring);
  return Math.min(h, heightAt(cx, cy)) - foot;
}

/** La quota più alta del terreno sotto un anello: le altezze dei corpi si contano da qui. */
function groundOf(ring: readonly Pt[], heightAt: (x: number, y: number) => number): number {
  let h = -Infinity;
  for (const [x, y] of ring) h = Math.max(h, heightAt(x, y));
  return h;
}

function castle(k: Kit, b: BuildingData, s: LandmarkStyle, heightAt: (x: number, y: number) => number): void {
  const c = s.castello;
  const [outer, ...holes] = b.a;
  const z0 = footOf(outer!, heightAt, s.piede);
  const g = groundOf(outer!, heightAt);
  // Mura con il cortile, camminamento in cima e merli sul bordo esterno.
  k.prism(outer!, holes, z0, g + c.muri, c.pietra, c.camminamento);
  k.merlons(outer!, g + c.muri, c.merli, c.pietra);
  // Torri: cilindri larghi e bassi con il cordone e la merlatura.
  for (const t of c.torri) {
    const tz0 = Math.min(z0, heightAt(t.x, t.y) - s.piede);
    const top = g + c.torriAlte;
    k.cylinder(t.x, t.y, t.r, tz0, top, c.lati, c.pietra, c.camminamento);
    const band = g + c.torriAlte * c.cordone.a;
    k.cylinder(t.x, t.y, t.r + c.cordone.sporge, band, band + c.cordone.alto, c.lati, c.cordoneColore);
    k.merlonRing(t.x, t.y, t.r - c.merli.spesso / 2, top, c.merli, c.pietra);
  }
}

function bridge(k: Kit, l: LandmarkData, s: LandmarkStyle, input: LandmarkInput): void {
  const p = s.ponte;
  const [[ax, ay], [bx, by]] = l.capi!;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  // Normale a sinistra del verso del ponte.
  const nx = -uy;
  const ny = ux;
  const { heightAt } = input;
  const width = input.roadWidths[p.classe];
  if (width === undefined) throw new Error(`Ponte: manca la larghezza delle strade di classe ${p.classe}`);
  const deck = bridgeDeck(l, input);
  const half = width / 2 + p.trave.scosta;
  const n = p.trave.segmenti;
  // Travata in acciaio scuro ad arco ribassato: alta ai capi, sottile in mezzo.
  const depth = (t: number) => p.trave.mezzo + (p.trave.capi - p.trave.mezzo) * (2 * t - 1) ** 2;
  const at = (t: number, side: number): Pt => [ax + (bx - ax) * t + nx * side, ay + (by - ay) * t + ny * side];
  const z = (t: number, side: number) => deck(t, Math.sign(side));
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    for (const side of [-half, half]) {
      const [x0, y0] = at(t0, side);
      const [x1, y1] = at(t1, side);
      k.quad([x0, y0, z(t0, side) - depth(t0)], [x1, y1, z(t1, side) - depth(t1)], [x1, y1, z(t1, side)], [x0, y0, z(t0, side)], p.acciaio);
      // Corrimano della ringhiera.
      const r = p.ringhiera;
      k.quad([x0, y0, z(t0, side) + r.alta - r.spessa], [x1, y1, z(t1, side) + r.alta - r.spessa], [x1, y1, z(t1, side) + r.alta], [x0, y0, z(t0, side) + r.alta], p.acciaio);
    }
    // Il fondo della travata, tra le due travi.
    const [l0x, l0y] = at(t0, -half);
    const [l1x, l1y] = at(t1, -half);
    const [r0x, r0y] = at(t0, half);
    const [r1x, r1y] = at(t1, half);
    k.quad([l0x, l0y, z(t0, -1) - depth(t0)], [l1x, l1y, z(t1, -1) - depth(t1)], [r1x, r1y, z(t1, 1) - depth(t1)], [r0x, r0y, z(t0, 1) - depth(t0)], p.acciaio);
  }
  // Montanti della ringhiera.
  const posts = Math.max(2, Math.round(len / p.ringhiera.montantiOgni));
  const angle = Math.atan2(uy, ux);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    for (const side of [-half, half]) {
      const [x, y] = at(t, side);
      k.box(x, y, p.ringhiera.spessa, p.ringhiera.spessa, angle, z(t, side), z(t, side) + p.ringhiera.alta, p.acciaio);
    }
  }
  // Torrette in pietra chiara ai due capi, ai lati della strada, appena fuori dal ponte.
  const tw = p.torrette;
  for (const [t, out] of [
    [0, -1],
    [1, 1],
  ] as const) {
    for (const side of [-1, 1]) {
      const [x, y] = at(t, side * (half + tw.scosta));
      const cx = x + ux * out * tw.rientro;
      const cy = y + uy * out * tw.rientro;
      const ring = rectangle(cx, cy, tw.lato, tw.lato, angle);
      k.prism(ring, [], footOf(ring, heightAt, s.piede), z(t, side) + tw.sopra, p.pietra, p.pietra);
    }
  }
}

/**
 * La quota della strada sul ponte, come la disegna `roads.ts` (`addRibbon` con `bridge`): il più alto
 * tra il terreno al bordo e la retta tra le quote dei capi, più la quota della strada della sua
 * classe. `t` va da 0 a 1 lungo il ponte; `side` −1 è il bordo destro, +1 il sinistro.
 */
export function bridgeDeck(l: LandmarkData, input: LandmarkInput): (t: number, side: number) => number {
  const p = input.style.ponte;
  const [[ax, ay], [bx, by]] = l.capi!;
  const len = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const w = (input.roadWidths[p.classe] ?? 0) / 2;
  const lift = input.roadLift(p.classe);
  const h0 = input.heightAt(ax, ay);
  const h1 = input.heightAt(bx, by);
  return (t, side) => {
    const x = ax + (bx - ax) * t + nx * w * side;
    const y = ay + (by - ay) * t + ny * w * side;
    return Math.max(input.heightAt(x, y), h0 + (h1 - h0) * t) + lift;
  };
}

/** L'estremità del rettangolo più vicina a `front`, e versi: `u` dentro il corpo, `r` a destra di chi guarda la facciata. */
function frontOf(box: ReturnType<typeof orientedBox>, front: Pt): { fx: number; fy: number; ux: number; uy: number; rx: number; ry: number } {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const sign = (front[0] - box.cx) * c + (front[1] - box.cy) * s >= 0 ? 1 : -1;
  const ux = -sign * c;
  const uy = -sign * s;
  // Chi guarda la facciata da fuori ha davanti `u`: la sua destra è `u` girato di −90°.
  return { fx: box.cx + (sign * c * box.long) / 2, fy: box.cy + (sign * s * box.long) / 2, ux, uy, rx: uy, ry: -ux };
}

/** Il primo muro della sagoma lungo un raggio: distanza e verso del tratto colpito (null se nessuno). */
export function rayHit(ring: readonly Pt[], ox: number, oy: number, dx: number, dy: number): { t: number; ex: number; ey: number } | null {
  let best: { t: number; ex: number; ey: number } | null = null;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j]!;
    const [bx, by] = ring[i]!;
    const sx = bx - ax;
    const sy = by - ay;
    const den = dx * sy - dy * sx;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((ax - ox) * sy - (ay - oy) * sx) / den;
    const q = ((ax - ox) * dy - (ay - oy) * dx) / den;
    if (t <= 1e-9 || q < 0 || q > 1) continue;
    if (best === null || t < best.t) {
      const len = Math.hypot(sx, sy);
      best = { t, ex: sx / len, ey: sy / len };
    }
  }
  return best;
}

/** Facciata e campanile del Duomo: dove stanno, misurati sulla sagoma vera. */
export function cathedralLayout(outer: readonly Pt[], d: LandmarkStyle['duomo']): {
  front: { x: number; y: number; width: number; angle: number };
  tower: { x: number; y: number; angle: number };
  dome: { x: number; y: number };
  inward: Pt;
  right: Pt;
} {
  const box = orientedBox(outer);
  const f = frontOf(box, d.facciata);
  // La facciata va dal vertice più a sinistra a quello più a destra della sagoma vicino al fronte
  // (entro «entro» metri): larga quanto la chiesa, non quanto il rettangolo che conta i bracci, e
  // girata come il fronte vero, che può essere un poco storto.
  let left: Pt | null = null;
  let right: Pt | null = null;
  let [lo, hi] = [Infinity, -Infinity];
  for (const pt of outer) {
    const u = (pt[0] - f.fx) * f.ux + (pt[1] - f.fy) * f.uy;
    if (u > d.fronte.entro) continue;
    const v = (pt[0] - f.fx) * f.rx + (pt[1] - f.fy) * f.ry;
    if (v < lo) [lo, left] = [v, pt];
    if (v > hi) [hi, right] = [v, pt];
  }
  if (left === null || right === null) throw new Error('Duomo: nessun vertice della sagoma vicino al fronte');
  const width = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const [rx, ry] = [(right[0] - left[0]) / width, (right[1] - left[1]) / width];
  const [px, py] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const [ux, uy] = [-ry, rx];
  const cp = d.campanile;
  // Il campanile si appoggia al muro della sagoma, dal lato scritto nei dati, girato come quel muro.
  const side = cp.verso === 'destra' ? 1 : -1;
  const ax = px + ux * cp.dalFronte;
  const ay = py + uy * cp.dalFronte;
  const wall = rayHit(outer, ax, ay, rx * side, ry * side);
  let tower = { x: ax + rx * side * (width / 2 + cp.lato / 2), y: ay + ry * side * (width / 2 + cp.lato / 2), angle: Math.atan2(ry, rx) };
  if (wall) {
    const [wx, wy] = [ax + rx * side * wall.t, ay + ry * side * wall.t];
    // La normale del muro verso fuori (lontano dal punto di partenza del raggio).
    let [nx, ny] = [-wall.ey, wall.ex];
    if (nx * rx * side + ny * ry * side < 0) [nx, ny] = [-nx, -ny];
    const off = cp.lato / 2 - cp.appoggio;
    tower = { x: wx + nx * off, y: wy + ny * off, angle: Math.atan2(wall.ey, wall.ex) };
  }
  return {
    front: { x: px, y: py, width, angle: Math.atan2(ry, rx) },
    tower,
    dome: { x: px + ux * box.long * d.cupola.dalFronte, y: py + uy * box.long * d.cupola.dalFronte },
    inward: [ux, uy],
    right: [rx, ry],
  };
}

function cathedral(k: Kit, b: BuildingData, s: LandmarkStyle, heightAt: (x: number, y: number) => number): void {
  const d = s.duomo;
  const [outer, ...holes] = b.a;
  const z0 = footOf(outer!, heightAt, s.piede);
  const g = groundOf(outer!, heightAt);
  k.prism(outer!, holes, z0, g + d.corpo, d.colore, d.tetto);
  const lay = cathedralLayout(outer!, d);
  const [ux, uy] = lay.inward;
  const [rx, ry] = lay.right;
  // La facciata: più alta del corpo, con il timpano.
  const fr = d.fronte;
  const fx = lay.front.x + (ux * fr.spesso) / 2;
  const fy = lay.front.y + (uy * fr.spesso) / 2;
  const w = lay.front.width / 2;
  k.box(fx, fy, lay.front.width, fr.spesso, lay.front.angle, z0, g + fr.alto, d.colore);
  const top = g + fr.alto;
  const ox = (ux * fr.spesso) / 2;
  const oy = (uy * fr.spesso) / 2;
  for (const side of [1, -1]) {
    k.tri([fx + rx * w - ox * side, fy + ry * w - oy * side, top], [fx - rx * w - ox * side, fy - ry * w - oy * side, top], [fx - ox * side, fy - oy * side, top + fr.timpano], d.colore);
  }
  for (const side of [1, -1]) {
    const ex = fx + rx * w * side;
    const ey = fy + ry * w * side;
    k.quad([ex - ox, ey - oy, top], [ex + ox, ey + oy, top], [fx + ox, fy + oy, top + fr.timpano], [fx - ox, fy - oy, top + fr.timpano], d.tetto);
  }
  // Il campanile, appoggiato al fianco della navata.
  const cp = d.campanile;
  const { x: cx, y: cy, angle: across } = lay.tower;
  k.box(cx, cy, cp.lato, cp.lato, across, Math.min(z0, heightAt(cx, cy) - s.piede), g + cp.alto, d.colore);
  k.cone(cx, cy, (cp.lato / 2) * Math.SQRT2, g + cp.alto, g + cp.alto + cp.punta, 4, d.tetto, across + Math.PI / 4);
  // La cupola sull'incrocio: tamburo, calotta e lanterna.
  const cu = d.cupola;
  const { x: dx, y: dy } = lay.dome;
  const roof = g + d.corpo;
  const ln = cu.lanterna;
  k.cylinder(dx, dy, cu.raggio, roof - cu.dentro, roof + cu.tamburo, cu.lati, d.colore);
  k.dome(dx, dy, cu.raggio, roof + cu.tamburo, cu.fasce, cu.lati, d.cupolaColore);
  k.cylinder(dx, dy, cu.raggio * ln.raggio, roof + cu.tamburo + cu.raggio * ln.da, roof + cu.tamburo + cu.raggio + ln.alta, ln.lati, d.colore, d.cupolaColore);
}

function government(k: Kit, b: BuildingData, s: LandmarkStyle, heightAt: (x: number, y: number) => number, quay: LandmarkInput['quay'], sea: LandmarkInput['sea']): void {
  const p = s.governo;
  const [outer, ...holes] = b.a;
  const z0 = footOf(outer!, heightAt, s.piede);
  const g = groundOf(outer!, heightAt);
  k.prism(outer!, holes, z0, g + p.corpo, p.colore, p.colore);
  k.walls(outer!, g + p.corpo, g + p.corpo + p.cornice, p.corniceColore);
  // Le due torri ai capi della facciata sul mare.
  const [[ax, ay], [bx, by]] = p.fronte;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const angle = Math.atan2(uy, ux);
  const [cx, cy] = centroid(outer!);
  // Il verso «fuori» della facciata: lontano dal centro del palazzo.
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  let ox = uy;
  let oy = -ux;
  if ((mx - cx) * ox + (my - cy) * oy < 0) [ox, oy] = [-ox, -oy];
  const t = p.torri;
  for (const [x, y, dir] of [
    [ax, ay, 1],
    [bx, by, -1],
  ] as const) {
    const tx = x + ux * dir * t.rientro - ox * t.lato * 0.5;
    const ty = y + uy * dir * t.rientro - oy * t.lato * 0.5;
    k.box(tx, ty, t.lato, t.lato, angle, g + p.corpo - t.dentro, g + p.corpo + t.sopra, p.colore, p.corniceColore);
  }
  // Il belvedere a mezzo cerchio davanti alla facciata, verso il mare.
  const bv = p.belvedere;
  const bcx = mx + ox * bv.davanti;
  const bcy = my + oy * bv.davanti;
  const base = Math.atan2(oy, ox) - Math.PI / 2;
  const arc: Pt[] = [];
  for (let i = 0; i <= bv.lati; i++) {
    const a = base + (i / bv.lati) * Math.PI;
    arc.push([bcx + bv.raggio * Math.cos(a), bcy + bv.raggio * Math.sin(a)]);
  }
  // Il lato dritto rientra verso terra di «rientro» metri: copre la riva anche dove è curva, senza
  // lasciare cunei d'acqua ai due capi.
  const [e0, e1] = [arc[0]!, arc[arc.length - 1]!];
  const ring: Pt[] = [...arc, [e1[0] - ox * bv.rientro, e1[1] - oy * bv.rientro], [e0[0] - ox * bv.rientro, e0[1] - oy * bv.rientro]];
  // La quota: appena sopra la banchina che `waterfront.ts` disegna sulla riva coperta dalla piazza,
  // con la sua stessa regola e dagli stessi punti (i vertici della riva, verso terra di traverso al
  // loro tratto). Se la riva non passa di lì, vale la regola letta dal mezzo del lato dritto.
  let quayTop = -Infinity;
  for (const r of sea) {
    for (let i = 1; i < r.length; i++) {
      const [x1, y1] = r[i - 1]!;
      const [x2, y2] = r[i]!;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.5) continue;
      const [rx, ry] = [(y2 - y1) / len, -(x2 - x1) / len];
      for (const [x, y] of [r[i - 1]!, r[i]!]) {
        // Nella fascia sotto il lato dritto, allargata di «margine» (i capi stanno sul bordo).
        const along = (x - bcx) * -oy + (y - bcy) * ox;
        const back = -((x - bcx) * ox + (y - bcy) * oy);
        if (Math.abs(along) > bv.raggio + bv.margine || back < -bv.margine || back > bv.rientro + bv.margine) continue;
        quayTop = Math.max(quayTop, quayLevel(quay, heightAt, x, y, rx, ry));
      }
    }
  }
  if (!Number.isFinite(quayTop)) quayTop = quayLevel(quay, heightAt, bcx, bcy, -ox, -oy);
  const top = quayTop + bv.sopraBanchina;
  k.prism(ring, [], Math.min(footOf(ring, heightAt, s.piede), -s.piede), top, p.corniceColore, p.selciato);
  k.fence(arc, top, top + bv.parapetto, p.corniceColore);
}

function cocathedral(k: Kit, b: BuildingData, s: LandmarkStyle, heightAt: (x: number, y: number) => number): void {
  const c = s.concattedrale;
  const [outer, ...holes] = b.a;
  const z0 = footOf(outer!, heightAt, s.piede);
  const g = groundOf(outer!, heightAt);
  k.prism(outer!, holes, z0, g + c.fascia, c.fasciaColore, c.fasciaColore);
  k.prism(outer!, holes, g + c.fascia, g + c.corpo, c.bianco, c.bianco);
  // La «vela»: un grande traforo bianco, di traverso sulla navata, mai più larga della sagoma.
  const v = c.vela;
  const box = orientedBox(outer!);
  const across = box.angle + Math.PI / 2;
  const [cx, cy] = [box.cx, box.cy];
  const ax = Math.cos(across);
  const ay = Math.sin(across);
  const wide = Math.min(v.larga, box.wide);
  const roof = g + c.corpo - v.dentro;
  const top = g + v.alta;
  for (let i = 0; i < v.montanti; i++) {
    const t = v.montanti === 1 ? 0 : i / (v.montanti - 1) - 0.5;
    const x = cx + ax * t * (wide - v.barra);
    const y = cy + ay * t * (wide - v.barra);
    // Un montante fuori dal tetto scende fino a terra.
    k.box(x, y, v.barra, v.spessa, across, insideRing([x, y], outer!) ? roof : z0, top, c.bianco);
  }
  const rows = Math.max(1, Math.floor((top - roof) / v.traversiOgni));
  for (let r = 0; r <= rows; r++) {
    const z = top - r * v.traversiOgni;
    k.box(cx, cy, wide, v.spessa, across, z - v.barra, z, c.bianco);
  }
}

function sailors(k: Kit, l: LandmarkData, s: LandmarkStyle, heightAt: (x: number, y: number) => number): void {
  const m = s.marinai;
  const facing = (m.verso * Math.PI) / 180;
  // Le sagome stanno di traverso rispetto allo sguardo: si vedono dal mare e dal lungomare.
  const across = facing + Math.PI / 2;
  const ring = rectangle(l.x, l.y, m.base.lunga, m.base.larga, across);
  const g = groundOf(ring, heightAt);
  k.prism(ring, [], footOf(ring, heightAt, s.piede), g + m.base.alta, m.baseColore, m.baseColore);
  const ax = Math.cos(across);
  const ay = Math.sin(across);
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const z0 = g + m.base.alta;
  const half = m.spessore / 2;
  for (const side of [-1, 1]) {
    // Le due figure sono un poco sfalsate in avanti e indietro: le braccia tese si incrociano
    // senza stare sullo stesso piano.
    const ox = l.x + ax * side * m.scosta + fx * side * m.sfalsa;
    const oy = l.y + ay * side * m.scosta + fy * side * m.sfalsa;
    for (const part of m.sagoma) {
      // La seconda figura è la prima allo specchio: il braccio alzato sta verso fuori, quello teso
      // attraversa la compagna.
      const pts = part.map(([u, w]) => [u * side, w] as Pt);
      const ccw = signed(pts) >= 0 ? pts : [...pts].reverse();
      const face = (d: number): V3[] => ccw.map(([u, w]) => [ox + ax * u + fx * d, oy + ay * u + fy * d, z0 + w]);
      const front = face(half);
      const back = face(-half);
      const shape = ccw.map(([u, w]) => new THREE.Vector2(u, w));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, []) as [number, number, number][]) {
        k.tri(front[a]!, front[b]!, front[c]!, m.metallo);
        k.tri(back[a]!, back[c]!, back[b]!, m.metallo);
      }
      for (let i = 0, j = ccw.length - 1; i < ccw.length; j = i++) k.quad(back[j]!, back[i]!, front[i]!, front[j]!, m.metallo);
    }
  }
}

function signed(ring: readonly Pt[]): number {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j]![0] - ring[i]![0]) * (ring[j]![1] + ring[i]![1]);
  return s / 2;
}

/** Costruisce tutti i luoghi simbolo che i dati conoscono. */
export function buildLandmarks(input: LandmarkInput): Landmarks {
  const { style: s, heightAt } = input;
  const byId = new Map<number, BuildingData>();
  const wanted = new Set(input.landmarks.flatMap((l) => (l.edificio === undefined ? [] : [l.edificio])));
  for (const b of input.buildings) if (wanted.has(b.id)) byId.set(b.id, b);
  const kit = new Kit();
  const replaced = new Set<number>();
  const built: Landmarks['built'] = new Map();
  for (const l of input.landmarks) {
    const start = kit.positions.length;
    const b = l.edificio === undefined ? undefined : byId.get(l.edificio);
    switch (l.chiave) {
      case 'castello':
        if (b) castle(kit, b, s, heightAt);
        break;
      case 'duomo':
        if (b) cathedral(kit, b, s, heightAt);
        break;
      case 'governo':
        if (b) government(kit, b, s, heightAt, input.quay, input.sea);
        break;
      case 'concattedrale':
        if (b) cocathedral(kit, b, s, heightAt);
        break;
      case 'ponte_girevole':
        if (l.capi) bridge(kit, l, s, input);
        break;
      case 'marinai':
        sailors(kit, l, s, heightAt);
        break;
      default:
        break;
    }
    if (kit.positions.length === start) continue;
    if (b) replaced.add(b.id);
    // Il rettangolo che contiene ciò che si è appena aggiunto (x e −z di three.js).
    const bounds: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = start; i < kit.positions.length; i += 3) {
      const x = kit.positions[i]!;
      const y = -kit.positions[i + 2]!;
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
    built.set(l.chiave, { x: l.x, y: l.y, bounds });
  }
  return { buffers: { positions: kit.positions, normals: kit.normals, colors: kit.colors }, replaced, built };
}
