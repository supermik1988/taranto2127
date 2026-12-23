/**
 * I luoghi che si toccano e l'aspetto dei lotti dello stabilimento (T2a), come numeri: contorni da
 * `lotti.json`, forme semplici da `stile-citta.json` (la grafica curata aspetta, D47). L'aspetto di
 * ogni lotto lo decide `looks.ts` leggendo lo stato del motore (regola 1). Tutto è ripetibile.
 */
import type { LotLook } from '../looks.js';
import { center, insideRing, rand, type BuildingData } from './buildings.js';
import type { View } from './camera.js';
import { Kit, centroid, orientedBox, rectangle } from './landmarks.js';
import type { Pt } from './sea.js';

/** Un luogo della partita sulla mappa: un lotto o un quartiere. */
export interface PlaceArea {
  id: string;
  kind: 'lot' | 'district';
  /** Contorni (anelli antiorari); senza, il luogo è un cerchio attorno al centro. */
  rings: Pt[][];
  center: Pt;
  /** Quanto si allarga attorno al centro, in metri. */
  radius: number;
  /** Inquadratura propria, per i quartieri fuori dalla zona giocabile. */
  view?: View;
}

/** `packages/content/geo/citta/lotti.json`. */
export interface LotData {
  lotti: Record<string, { contorno: Pt[] }>;
  stabilimento: Pt[][];
  quartieri: Record<string, { x: number; y: number; raggio: number; vista?: { x: number; y: number; distanza: number; inclinazione: number; azimut: number } }>;
}

/** Il quartiere che coincide con lo stabilimento. */
const PLANT_DISTRICT = 'area-industriale';

const radiusOf = (rings: readonly Pt[][], [cx, cy]: Pt): number => Math.max(...rings.flat().map(([x, y]) => Math.hypot(x - cx, y - cy)));

/** I luoghi nell'ordine in cui il tocco li cerca: i lotti, i quartieri con un contorno, lo stabilimento, i cerchi. */
export function placeAreas(d: LotData, quarters: Record<string, Pt[]>): PlaceArea[] {
  const outlined = (id: string, kind: PlaceArea['kind'], rings: Pt[][]): PlaceArea => {
    const c = centroid(rings[0]!);
    return { id, kind, rings, center: c, radius: radiusOf([rings[0]!], c) };
  };
  return [
    ...Object.entries(d.lotti).map(([id, l]) => outlined(id, 'lot', [l.contorno])),
    ...Object.entries(quarters).map(([id, ring]) => outlined(id, 'district', [ring])),
    outlined(PLANT_DISTRICT, 'district', d.stabilimento),
    ...Object.entries(d.quartieri).map(([id, q]): PlaceArea => {
      const v = q.vista;
      return {
        id,
        kind: 'district',
        rings: [],
        center: [q.x, q.y],
        radius: q.raggio,
        ...(v === undefined ? {} : { view: { x: v.x, y: v.y, distance: v.distanza, tilt: v.inclinazione, azimuth: v.azimut } }),
      };
    }),
  ];
}

/** Il luogo che contiene il punto, o null. */
export function placeAt(p: Pt, places: readonly PlaceArea[]): string | null {
  const found = places.find((a) => (a.rings.length > 0 ? a.rings.some((r) => insideRing(p, r)) : Math.hypot(p[0] - a.center[0], p[1] - a.center[1]) <= a.radius));
  return found?.id ?? null;
}

/** Gli edifici di ogni lotto (per il centro della sagoma): si disegnano a parte, perché spariscono con i lavori. */
export function buildingsOfLots(buildings: readonly BuildingData[], places: readonly PlaceArea[], skip: ReadonlySet<number>): Map<string, BuildingData[]> {
  const lots = places.filter((p) => p.kind === 'lot');
  const out = new Map<string, BuildingData[]>(lots.map((l) => [l.id, []]));
  for (const b of buildings) {
    const outer = b.a[0];
    if (skip.has(b.id) || !outer || outer.length < 3) continue;
    const c = center(outer);
    const lot = lots.find((l) => Math.hypot(c[0] - l.center[0], c[1] - l.center[1]) <= l.radius && insideRing(c, l.rings[0]!));
    if (lot !== undefined) out.get(lot.id)!.push(b);
  }
  return out;
}

// ---------- Terreno e contorni ----------

/** Ritaglio di un anello su un quadrato (Sutherland-Hodgman). */
function clipToCell(ring: readonly Pt[], x0: number, y0: number, x1: number, y1: number): Pt[] {
  let out: Pt[] = [...ring];
  const cut = (inside: (p: Pt) => boolean, cross: (a: Pt, b: Pt) => Pt) => {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[(i + input.length - 1) % input.length]!;
      const b = input[i]!;
      if (inside(a) !== inside(b)) out.push(cross(a, b));
      if (inside(b)) out.push(b);
    }
  };
  const atX = (x: number) => (a: Pt, b: Pt): Pt => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const atY = (y: number) => (a: Pt, b: Pt): Pt => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  cut((p) => p[0] >= x0, atX(x0));
  cut((p) => p[0] <= x1, atX(x1));
  cut((p) => p[1] >= y0, atY(y0));
  cut((p) => p[1] <= y1, atY(y1));
  return out;
}

/** Lato dei pezzi con cui un lotto si appoggia al terreno, e quanto ci sta sopra, in metri. */
const DRAPE_CELL = 15;
export const DRAPE_LIFT = 0.8;

/** Copre un contorno con un telo appoggiato al terreno, `lift` metri più in alto. */
export function drape(kit: Kit, ring: readonly Pt[], heightAt: (x: number, y: number) => number, lift: number, color: string): void {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const from = (v: number) => Math.floor(v / DRAPE_CELL) * DRAPE_CELL;
  for (let x = from(Math.min(...xs)); x < Math.max(...xs); x += DRAPE_CELL) {
    for (let y = from(Math.min(...ys)); y < Math.max(...ys); y += DRAPE_CELL) {
      const piece = clipToCell(ring, x, y, x + DRAPE_CELL, y + DRAPE_CELL);
      const at = ([px, py]: Pt): [number, number, number] => [px, py, heightAt(px, py) + lift];
      // Il pezzo è convesso quasi sempre (il quadrato è piccolo): un ventaglio basta.
      for (let i = 2; i < piece.length; i++) kit.tri(at(piece[0]!), at(piece[i - 1]!), at(piece[i]!), color);
    }
  }
}

/** La striscia di un contorno per lo shader della linea (vedi `border.ts`): si allarga ai due lati. */
export function ringRibbon(ring: readonly Pt[], heightAt: (x: number, y: number) => number, lift: number, step = 20): { positions: Float32Array; sides: Float32Array; indices: Uint32Array } {
  const points: { p: Pt; n: Pt }[] = [];
  const normal = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  const count = ring.length;
  for (let i = 0; i < count; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % count]!;
    const before = normal(ring[(i + count - 1) % count]!, a);
    const here = normal(a, b);
    // Allo spigolo la striscia segue la bisettrice, senza allungarsi troppo sugli angoli acuti.
    const sum: Pt = [before[0] + here[0], before[1] + here[1]];
    const l = Math.hypot(...sum) || 1;
    const stretch = Math.min(2, 2 / l);
    points.push({ p: a, n: [(sum[0] / l) * stretch, (sum[1] / l) * stretch] });
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 1; k < n; k++) points.push({ p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], n: here });
  }
  const m = points.length;
  const positions = new Float32Array(m * 6);
  const sides = new Float32Array(m * 6);
  const indices = new Uint32Array(m * 6);
  points.forEach(({ p: [x, y], n }, i) => {
    const h = heightAt(x, y) + lift;
    positions.set([x, h, -y, x, h, -y], i * 6);
    sides.set([n[0], -n[1], 0, -n[0], n[1], 0], i * 6);
    const [a, b] = [i * 2, ((i + 1) % m) * 2];
    indices.set([a, a + 1, b, a + 1, b + 1, b], i * 6);
  });
  return { positions, sides, indices };
}

// ---------- Aspetti ----------

type Size3 = [number, number, number];
interface TreeRules {
  passo: number;
  sposta: number;
  alti: [number, number];
  colori: string[];
  tronco: string;
}
/** `lotti` in `stile-citta.json`. */
export interface LotStyle {
  contorno: string;
  scelto: string;
  velo: number;
  fermo: { tinta: string };
  lavori: {
    terreno: string;
    recinto: { alto: number; colore: string };
    /** `contrappeso`: distanza dalla torre e lunghezza. */
    gru: { ogni: number; alta: number; torre: number; braccio: number; spessore: number; contrappeso: [number, number]; colore: string };
    basi: { passo: [number, number]; misure: Size3; colore: string };
  };
  acciaio: {
    terreno: string;
    capannoni: { passo: [number, number]; misure: Size3; pareti: string; tetti: string[] };
    camino: { alto: number; largo: number; colore: string; fumo: string; sbuffi: number[] };
  };
  bosco: { terreno: string; alberi: TreeRules };
  energia: {
    terreno: string;
    pannelli: { passo: [number, number]; misure: [number, number]; alto: number; colore: string; bordo: string };
    pale: { ogni: number; torre: number; palo: number; navicella: [number, number]; pala: number; larga: number; colore: string };
  };
  mare: { terreno: string; edifici: { passo: [number, number]; misure: Size3; pareti: string[]; tetti: string[] }; alberi: TreeRules };
}

/**
 * Punti di una griglia allineata al lato lungo del lotto, dove un rettangolo `long` × `wide` ci sta
 * tutto. Se il lotto è troppo stretto per la griglia, almeno il centro.
 */
export function gridInside(ring: readonly Pt[], pitch: readonly [number, number], long: number, wide: number): { points: Pt[]; angle: number } {
  const box = orientedBox(ring);
  const [c, s] = [Math.cos(box.angle), Math.sin(box.angle)];
  const nu = Math.max(1, Math.floor(box.long / pitch[0]));
  const nv = Math.max(1, Math.floor(box.wide / pitch[1]));
  const points: Pt[] = [];
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u = (i - (nu - 1) / 2) * pitch[0];
      const v = (j - (nv - 1) / 2) * pitch[1];
      const x = box.cx + u * c - v * s;
      const y = box.cy + u * s + v * c;
      if (rectangle(x, y, long, wide, box.angle).every((p) => insideRing(p, ring))) points.push([x, y]);
    }
  }
  if (points.length === 0) points.push(centroid(ring));
  return { points, angle: box.angle };
}

const pick = <T>(list: readonly T[], i: number, salt: number): T => list[Math.floor(rand(i, salt) * list.length) % list.length]!;
/** Quanto un corpo scende sotto il punto più basso del terreno: sui pendii non resta sospeso. */
const FOOT = 1.5;

/** Disegna un lotto trasformato o in cantiere. Fermo restano gli edifici di oggi: qui non c'è nulla. */
export function lotShapes(look: Exclude<LotLook, 'fermo'>, ring: readonly Pt[], s: LotStyle, heightAt: (x: number, y: number) => number): Kit {
  const kit = new Kit();
  drape(kit, ring, heightAt, DRAPE_LIFT, s[look].terreno);
  /** Un corpo appoggiato al terreno: alto `h` dal punto più alto sotto la sagoma. */
  const block = ([x, y]: Pt, [long, wide, h]: Size3, angle: number, wall: string, top: string) => {
    const under = [...rectangle(x, y, long, wide, angle), [x, y] as Pt].map((p) => heightAt(...p));
    kit.box(x, y, long, wide, angle, Math.min(...under) - FOOT, Math.max(...under) + h, wall, top);
  };
  const trees = (t: TreeRules, keep: (p: Pt) => boolean = () => true) => {
    gridInside(ring, [t.passo, t.passo], 2, 2).points.forEach(([gx, gy], i) => {
      const x = gx + (rand(i, 1) - 0.5) * 2 * t.sposta;
      const y = gy + (rand(i, 2) - 0.5) * 2 * t.sposta;
      if (!insideRing([x, y], ring) || !keep([x, y])) return;
      const tall = t.alti[0] + rand(i, 3) * (t.alti[1] - t.alti[0]);
      const h = heightAt(x, y);
      const crown = pick(t.colori, i, 4);
      kit.fence([[x - tall * 0.05, y], [x + tall * 0.05, y]], h, h + tall * 0.4, t.tronco);
      kit.cone(x, y, tall * 0.42, h + tall * 0.6, h + tall * 0.3, 5, crown);
      kit.cone(x, y, tall * 0.42, h + tall * 0.6, h + tall, 5, crown);
    });
  };
  switch (look) {
    case 'lavori': {
      const { recinto, gru, basi } = s.lavori;
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / DRAPE_CELL);
        for (let k = 0; k < n; k++) {
          const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          const [p, q] = [at(k / n), at((k + 1) / n)];
          const [hp, hq] = [heightAt(...p), heightAt(...q)];
          kit.quad([...p, hp], [...q, hq], [...q, hq + recinto.alto], [...p, hp + recinto.alto], recinto.colore);
        }
      }
      const floor = gridInside(ring, basi.passo, basi.misure[0], basi.misure[1]);
      for (const p of floor.points) block(p, basi.misure, floor.angle, basi.colore, basi.colore);
      gridInside(ring, [gru.ogni, gru.ogni], 20, 20).points.forEach(([x, y], i) => {
        const top = heightAt(x, y) + gru.alta;
        const angle = rand(i, 5) * Math.PI * 2;
        const [c, d] = [Math.cos(angle), Math.sin(angle)];
        kit.box(x, y, gru.torre, gru.torre, angle, heightAt(x, y), top + 6, gru.colore);
        // Il braccio sporge da una parte, il contrappeso dall'altra.
        kit.box(x + (c * gru.braccio) / 2, y + (d * gru.braccio) / 2, gru.braccio, gru.spessore, angle, top, top + gru.spessore, gru.colore);
        const [off, long] = gru.contrappeso;
        kit.box(x - c * off, y - d * off, long, gru.torre, angle, top - gru.spessore, top + gru.spessore, gru.colore);
      });
      break;
    }
    case 'acciaio': {
      const { capannoni, camino } = s.acciaio;
      const { points, angle } = gridInside(ring, capannoni.passo, capannoni.misure[0], capannoni.misure[1]);
      // Un posto della griglia, se ce n'è più d'uno, è per il camino.
      const chimney = points.length > 1 ? points[Math.floor(points.length / 2)]! : null;
      points.forEach((p, i) => {
        if (p !== chimney) block(p, capannoni.misure, angle, capannoni.pareti, pick(capannoni.tetti, i, 6));
      });
      const [x, y] = chimney ?? ring[0]!;
      const h = heightAt(x, y);
      kit.cylinder(x, y, camino.largo / 2, h - FOOT, h + camino.alto, 10, camino.colore);
      // Poco fumo: pochi sbuffi che si allontanano.
      for (const [k, r] of camino.sbuffi.entries()) {
        const z = h + camino.alto + 8 + k * 9;
        kit.cone(x + k * 9, y + k * 5, r, z, z + r, 7, camino.fumo);
        kit.cone(x + k * 9, y + k * 5, r, z, z - r * 0.7, 7, camino.fumo);
      }
      break;
    }
    case 'bosco':
      trees(s.bosco.alberi);
      break;
    case 'energia': {
      const { pannelli, pale } = s.energia;
      const turbines = gridInside(ring, [pale.ogni, pale.ogni], 30, 30).points;
      const [long, wide] = pannelli.misure;
      const { points, angle } = gridInside(ring, pannelli.passo, long, wide);
      const [c, d] = [Math.cos(angle), Math.sin(angle)];
      for (const [x, y] of points) {
        if (turbines.some((t) => Math.hypot(t[0] - x, t[1] - y) < long * 0.7)) continue;
        const h = heightAt(x, y);
        const corner = (u: number, v: number, z: number): Size3 => [x + u * c - v * d, y + u * d + v * c, h + z];
        const [low, high] = [corner(-long / 2, -wide / 2, 1), corner(long / 2, -wide / 2, 1)];
        const [far, near] = [corner(long / 2, wide / 2, pannelli.alto), corner(-long / 2, wide / 2, pannelli.alto)];
        kit.quad(low, high, far, near, pannelli.colore);
        // Il retro, fino a terra: da dietro si vede il telaio chiaro.
        kit.quad(near, far, corner(long / 2, wide / 2, 0), corner(-long / 2, wide / 2, 0), pannelli.bordo);
      }
      turbines.forEach(([x, y], i) => {
        const h = heightAt(x, y);
        const hub = h + pale.torre;
        kit.cylinder(x, y, pale.palo, h - FOOT, hub, 8, pale.colore);
        kit.box(x, y - 2, ...pale.navicella, 0, hub - 1.5, hub + 2, pale.colore);
        for (let b = 0; b < 3; b++) {
          const a = rand(i, 7) * Math.PI + (b * Math.PI * 2) / 3;
          const tip: Size3 = [x + Math.cos(a) * pale.pala, y - 7, hub + Math.sin(a) * pale.pala];
          const w = pale.larga;
          kit.tri([x - Math.sin(a) * w, y - 7, hub + Math.cos(a) * w], [x + Math.sin(a) * w, y - 7, hub - Math.cos(a) * w], tip, pale.colore);
        }
      });
      break;
    }
    case 'mare': {
      const { edifici, alberi } = s.mare;
      const { points, angle } = gridInside(ring, edifici.passo, edifici.misure[0], edifici.misure[1]);
      points.forEach((p, i) => block(p, edifici.misure, angle, pick(edifici.pareti, i, 8), pick(edifici.tetti, i, 9)));
      const clear = Math.hypot(edifici.misure[0], edifici.misure[1]) / 2 + 4;
      trees(alberi, (p) => points.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > clear));
      break;
    }
  }
  return kit;
}
