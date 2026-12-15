/**
 * Strade, marciapiedi e binari della città nuova (C4c) come nastri sul terreno, più i punti dei
 * lampioni. Qui solo numeri. Classi delle strade come in C4a (`strade.json`): 1 grandi vie,
 * 2 secondarie, 3 di quartiere, 4 locali e pedonali, 5 di servizio.
 */
import type { Pt } from './sea.js';

export interface RoadData {
  c: number;
  p?: 1;
  l: Pt[];
}

export interface RailData {
  s?: 1;
  l: Pt[];
}

/** Le regole di `stile-citta.json` per le strade. */
export interface RoadStyle {
  larghezze: number[];
  marciapiede: number;
  cordolo: number;
  sopraIlSuolo: number;
  lampioniOgni: number;
  binarioLargo: number;
}

/** Che cosa è ogni nastro (lo shader legge questo numero). */
export const STRIP = { asphalt: 0, sidewalk: 1, rail: 2 } as const;

export interface RibbonBuffers {
  positions: number[];
  /** metri lungo il nastro, posizione di traverso (0 a sinistra, 1 a destra), larghezza, metri mancanti alla fine. */
  strip: number[];
  /** tipo (STRIP), classe della strada, incrocio all'inizio (0/1), incrocio alla fine (0/1). */
  kind: number[];
  indices: number[];
}

export const emptyRibbons = (): RibbonBuffers => ({ positions: [], strip: [], kind: [], indices: [] });

/** Un punto almeno ogni `step` metri, per seguire il terreno. */
export function densify(line: readonly Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < line.length; i++) {
    const p = line[i]!;
    if (i > 0) {
      const a = line[i - 1]!;
      const n = Math.floor(Math.hypot(p[0] - a[0], p[1] - a[1]) / step);
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        out.push([a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t]);
      }
    }
    out.push(p);
  }
  return out;
}

/** Normali a sinistra di ogni vertice (media dei lati vicini, con il gomito limitato). */
function sideNormals(line: readonly Pt[]): Pt[] {
  const seg = (i: number): Pt => {
    const a = line[i]!;
    const b = line[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  return line.map((_, i) => {
    const n0 = i > 0 ? seg(i - 1) : seg(0);
    const n1 = i < line.length - 1 ? seg(i) : seg(i - 1);
    const sx = n0[0] + n1[0];
    const sy = n0[1] + n1[1];
    const l = Math.hypot(sx, sy);
    if (l < 1e-6) return n1;
    const m: Pt = [sx / l, sy / l];
    const cos = m[0] * n1[0] + m[1] * n1[1];
    const k = 1 / Math.max(0.5, cos); // gomito al più doppio
    return [m[0] * k, m[1] * k];
  });
}

export interface RibbonOptions {
  /** Distanza dal centro dei due bordi del nastro (sinistra positiva): es. [-w/2, w/2]. */
  from: number;
  to: number;
  lift: number;
  kind: number;
  roadClass: number;
  junctionStart: boolean;
  junctionEnd: boolean;
  /** Ponte: quota mai sotto la retta tra le quote dei capi. */
  bridge: boolean;
}

/** Aggiunge un nastro lungo la linea. Le quote seguono il terreno (o l'acqua) più `lift`. */
export function addRibbon(out: RibbonBuffers, line: readonly Pt[], heightAt: (x: number, y: number) => number, o: RibbonOptions): void {
  if (line.length < 2) return;
  const normals = sideNormals(line);
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = lengths[lengths.length - 1]!;
  const h0 = heightAt(...line[0]!);
  const h1 = heightAt(...line[line.length - 1]!);
  const width = o.to - o.from;
  const first = out.positions.length / 3;
  for (let i = 0; i < line.length; i++) {
    const [x, y] = line[i]!;
    const [nx, ny] = normals[i]!;
    const along = lengths[i]!;
    for (const [side, d] of [
      [0, o.to],
      [1, o.from],
    ] as const) {
      const px = x + nx * d;
      const py = y + ny * d;
      let h = heightAt(px, py);
      if (o.bridge) h = Math.max(h, h0 + ((h1 - h0) * along) / Math.max(total, 1e-6));
      out.positions.push(px, h + o.lift, -py);
      out.strip.push(along, side, width, total - along);
      out.kind.push(o.kind, o.roadClass, o.junctionStart ? 1 : 0, o.junctionEnd ? 1 : 0);
    }
    if (i > 0) {
      const a = first + 2 * (i - 1);
      // a sinistra (a), a destra (a + 1), poi i due successivi: rivolti in alto con z = −y
      out.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
}

/** Gli estremi delle strade toccati da almeno un'altra strada: lì ci sono gli incroci. */
export function junctions(roads: readonly RoadData[]): Set<string> {
  const count = new Map<string, number>();
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  for (const r of roads) {
    const seen = new Set<string>();
    for (const p of r.l) {
      const k = key(p);
      if (seen.has(k)) continue;
      seen.add(k);
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  return new Set([...count].filter(([, n]) => n >= 2).map(([k]) => k));
}

/** I lampioni lungo una strada: uno ogni `every` metri, alternati ai due lati, sul marciapiede. */
export function lampPoints(line: readonly Pt[], offset: number, every: number): { x: number; y: number; angle: number }[] {
  const out: { x: number; y: number; angle: number }[] = [];
  let carry = every / 2;
  let side = 1;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    let t = carry;
    while (t <= len) {
      out.push({ x: a[0] + ux * t - uy * offset * side, y: a[1] + uy * t + ux * offset * side, angle: Math.atan2(uy, ux) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      side = -side;
      t += every;
    }
    carry = t - len;
  }
  return out;
}

export interface RoadInput {
  roads: readonly RoadData[];
  rails: readonly RailData[];
  style: RoadStyle;
  heightAt: (x: number, y: number) => number;
  /** Se un punto è in città: lì ci sono marciapiedi, strisce e lampioni. */
  urban: (x: number, y: number) => boolean;
  /** Lato dei riquadri in metri. */
  tile: number;
}

export interface RoadTile {
  key: string;
  x: number;
  y: number;
  ribbons: RibbonBuffers;
  /** Marciapiedi a parte: da lontano non si vedono e non si disegnano. */
  sidewalks: RibbonBuffers;
  lamps: { x: number; y: number; angle: number }[];
}

const SEGMENT = 15;

/** Strade e binari, a riquadri (il riquadro di una linea è quello del suo primo punto). */
export function buildRoads(input: RoadInput): RoadTile[] {
  const { style: s, heightAt } = input;
  const tiles = new Map<string, RoadTile>();
  const tileOf = (p: Pt) => {
    const tx = Math.floor(p[0] / input.tile);
    const ty = Math.floor(p[1] / input.tile);
    const key = `${tx}:${ty}`;
    let t = tiles.get(key);
    if (!t) {
      t = { key, x: (tx + 0.5) * input.tile, y: (ty + 0.5) * input.tile, ribbons: emptyRibbons(), sidewalks: emptyRibbons(), lamps: [] };
      tiles.set(key, t);
    }
    return t;
  };
  const cross = junctions(input.roads);
  // Prima le strade minori: le maggiori, sopra, coprono gli incroci.
  const ordered = [...input.roads].sort((a, b) => b.c - a.c);
  for (const r of ordered) {
    const w = s.larghezze[r.c] ?? s.larghezze[s.larghezze.length - 1]!;
    const line = densify(r.l, SEGMENT);
    const t = tileOf(r.l[0]!);
    const mid = r.l[Math.floor(r.l.length / 2)]!;
    const city = r.c >= 2 && r.c <= 4 && input.urban(mid[0], mid[1]);
    const start = cross.has(`${r.l[0]![0]},${r.l[0]![1]}`);
    const end = cross.has(`${r.l[r.l.length - 1]![0]},${r.l[r.l.length - 1]![1]}`);
    const lift = s.sopraIlSuolo + (5 - r.c) * 0.03;
    const bridge = r.p === 1;
    addRibbon(t.ribbons, line, heightAt, { from: -w / 2, to: w / 2, lift, kind: STRIP.asphalt, roadClass: r.c, junctionStart: start, junctionEnd: end, bridge });
    if (!city || bridge) continue;
    for (const sign of [1, -1]) {
      const a = (w / 2) * sign;
      const b = (w / 2 + s.marciapiede) * sign;
      addRibbon(t.sidewalks, line, heightAt, {
        from: Math.min(a, b),
        to: Math.max(a, b),
        lift: lift + s.cordolo,
        kind: STRIP.sidewalk,
        roadClass: r.c,
        junctionStart: start,
        junctionEnd: end,
        bridge: false,
      });
    }
    t.lamps.push(...lampPoints(r.l, w / 2 + s.marciapiede * 0.6, s.lampioniOgni));
  }
  for (const rail of input.rails) {
    const line = densify(rail.l, SEGMENT);
    const t = tileOf(rail.l[0]!);
    const half = s.binarioLargo / 2;
    addRibbon(t.ribbons, line, heightAt, { from: -half, to: half, lift: s.sopraIlSuolo, kind: STRIP.rail, roadClass: 0, junctionStart: false, junctionEnd: false, bridge: false });
  }
  return [...tiles.values()].sort((a, b) => a.key.localeCompare(b.key));
}
