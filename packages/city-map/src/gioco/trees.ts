/**
 * Gli alberi della città nuova (C4d): uliveti a filari dalla carta delle colture, boschi, parchi,
 * viali e cortili. Qui solo numeri: la geometria di three.js la fa `tree-mesh.ts`. Tutto a regole
 * fisse dal punto (nessun caso vero): stessi alberi a ogni apertura.
 * Coordinate: x verso est e y verso nord, in metri dal centro del plastico.
 */
import { insideRing, signedArea, type Bounds, type BuildingData } from './buildings.js';
import { paintRings, patchHash } from './crops.js';
import { RoadIndex } from './road-index.js';
import type { RoadData, RoadStyle } from './roads.js';
import type { Pt } from './sea.js';
import type { CellGrid } from './terrain.js';

/** Le tre sagome: ulivo, pino a ombrello, latifoglia. */
export const TREE = { olive: 0, pine: 1, broadleaf: 2 } as const;
export type TreeKind = (typeof TREE)[keyof typeof TREE];
export const TREE_KINDS: readonly TreeKind[] = [TREE.olive, TREE.pine, TREE.broadleaf];

/** Le regole di `stile-citta.json` per gli alberi. */
export interface TreeStyle {
  /** Lato dei riquadri degli alberi, in metri (più piccoli di quelli degli edifici: sono fitti). */
  riquadro: number;
  /** Uliveti: sesto d'impianto, spostamento massimo dal filare, lato dei campi con lo stesso orientamento. */
  uliveti: { passo: number; spostamento: number; campo: number; alti: number[] };
  /** Boschi: passo della griglia, spostamento, quota di pini. */
  boschi: { passo: number; spostamento: number; pini: number; alti: number[] };
  parchi: { passo: number; spostamento: number; pini: number; alti: number[] };
  /** Viali: classi delle strade di città alberate, quota delle strade che lo sono, passo, posto sul marciapiede. */
  viali: { classi: number[]; quota: number; ogni: number; posto: number; margine: number; lontanoDaIncroci: number; alti: number[] };
  /** Cortili veri dei dati: superficie minima, metri quadri per albero, massimo per cortile. */
  cortili: { minimoM2: number; m2PerAlbero: number; massimo: number; daiMuri: number; alti: number[] };
  /** Nessun albero di campagna così vicino al bordo delle strade, in metri. */
  lontanoDaStrade: number;
  /** Tinta di ogni albero: moltiplica il colore, tra questi due valori. */
  variaColore: number[];
}

/** Strade segnate a ogni passo della costruzione: così nessun passo dura più di pochi millesimi. */
const ROADS_PER_STEP = 40;
/** Edifici con cortili per passo. */
const COURTS_PER_STEP = 20;

/** Codici della carta delle colture (C4a, `colture.json`). */
const CROP = { olives: 2, woods: 5 } as const;

/** Gli alberi di un riquadro: per ogni sagoma, cinque numeri ad albero (x, y, alto, tinta, angolo). */
export interface TreeTile {
  key: string;
  bounds: Bounds;
  trees: Record<TreeKind, Float32Array>;
  count: number;
}

export interface TreeInput {
  crops: { codes: Uint8Array; grid: CellGrid };
  /** Anelli dei parchi (`aree.json`, usi.parchi). */
  parks: readonly (readonly Pt[])[];
  roads: readonly RoadData[];
  buildings: readonly BuildingData[];
  style: TreeStyle;
  roadStyle: RoadStyle;
  /** Il punto è in città (dove le grandi vie hanno marciapiedi e viali). */
  urban: (x: number, y: number) => boolean;
  /** Lato dei riquadri, in metri. */
  tile: number;
}

const between = (range: readonly number[], t: number) => range[0]! + (range[1]! - range[0]!) * t;
const h2 = (a: number, b: number, salt: number) => patchHash(a * 31 + salt, b * 17 - salt * 7);

/** La cella della griglia che contiene il punto, o −1 fuori. */
export function cellIndex(g: CellGrid, x: number, y: number): number {
  const c = Math.round((x - g.x0) / g.stepX);
  const r = Math.round((g.y0 - y) / g.stepY);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? -1 : r * g.cols + c;
}

/** Segna le celle che arrivano a meno di `reach` metri dal bordo di ogni strada. */
export function markRoads(target: Uint8Array, g: CellGrid, roads: readonly RoadData[], widths: readonly number[], reach: number, value: number, clip?: Bounds): void {
  const step = Math.min(g.stepX, g.stepY) / 2;
  // Mezza diagonale della cella in più: ogni punto di una cella segnata, non solo il centro, resta
  // ad almeno `reach` metri dal bordo della strada.
  const slack = Math.hypot(g.stepX, g.stepY) / 2;
  for (const road of roads) {
    const r = (widths[road.c] ?? 0) / 2 + reach + slack;
    const r2 = r * r;
    const nc = Math.ceil(r / g.stepX);
    const nr = Math.ceil(r / g.stepY);
    for (let i = 1; i < road.l.length; i++) {
      const a = road.l[i - 1]!;
      const b = road.l[i]!;
      // Un tratto fuori dal riquadro (più la larghezza) non tocca le sue celle.
      if (clip && (Math.max(a[0], b[0]) < clip[0] - r || Math.max(a[1], b[1]) < clip[1] - r || Math.min(a[0], b[0]) > clip[2] + r || Math.min(a[1], b[1]) > clip[3] + r)) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n;
        const y = a[1] + ((b[1] - a[1]) * k) / n;
        const c0 = Math.round((x - g.x0) / g.stepX);
        const r0 = Math.round((g.y0 - y) / g.stepY);
        for (let dr = -nr; dr <= nr; dr++) {
          const rr = r0 + dr;
          if (rr < 0 || rr >= g.rows) continue;
          for (let dc = -nc; dc <= nc; dc++) {
            const cc = c0 + dc;
            if (cc < 0 || cc >= g.cols) continue;
            const dx = g.x0 + cc * g.stepX - x;
            const dy = g.y0 - rr * g.stepY - y;
            if (dx * dx + dy * dy <= r2) target[rr * g.cols + cc] = value;
          }
        }
      }
    }
  }
}

/** Raccoglie gli alberi per riquadro e per sagoma. */
class Collector {
  readonly lists = new Map<string, { bounds: Bounds; trees: Record<TreeKind, number[]> }>();
  constructor(private readonly side: number) {}
  add(kind: TreeKind, x: number, y: number, tall: number, tint: number, angle: number): void {
    const tx = Math.floor(x / this.side);
    const ty = Math.floor(y / this.side);
    const key = `${tx}:${ty}`;
    let t = this.lists.get(key);
    if (!t) {
      t = { bounds: [tx * this.side, ty * this.side, (tx + 1) * this.side, (ty + 1) * this.side], trees: { 0: [], 1: [], 2: [] } };
      this.lists.set(key, t);
    }
    t.trees[kind].push(x, y, tall, tint, angle);
  }
}

const tintOf = (s: TreeStyle, t: number) => between(s.variaColore, t);

/**
 * Viali: alberi su entrambi i marciapiedi di una parte delle vie di città, a passo fisso, lontani
 * dagli incroci e dai lampioni (che stanno a metà di ogni tratto di `lampioniOgni` metri).
 */
export function avenueTrees(input: TreeInput, out: Collector, indices: Iterable<number>, roadIndex: RoadIndex): void {
  const s = input.style.viali;
  const rs = input.roadStyle;
  for (const index of indices) {
    const road = input.roads[index]!;
    if (!s.classi.includes(road.c) || road.p === 1) continue;
    if (patchHash(index, 4049) >= s.quota) continue;
    const mid = road.l[Math.floor(road.l.length / 2)]!;
    if (!input.urban(mid[0], mid[1])) continue;
    const offset = (rs.larghezze[road.c] ?? 0) / 2 + rs.marciapiede * s.posto;
    let total = 0;
    for (let i = 1; i < road.l.length; i++) total += Math.hypot(road.l[i]![0] - road.l[i - 1]![0], road.l[i]![1] - road.l[i - 1]![1]);
    let walked = 0;
    let next = s.margine;
    for (let i = 1; i < road.l.length; i++) {
      const a = road.l[i - 1]!;
      const b = road.l[i]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      for (; next <= walked + len && next <= total - s.margine; next += s.ogni) {
        const phase = (((next - rs.lampioniOgni / 2) % rs.lampioniOgni) + rs.lampioniOgni) % rs.lampioniOgni;
        if (Math.min(phase, rs.lampioniOgni - phase) < s.ogni / 2) continue; // il lampione sta qui
        const t = next - walked;
        const x = a[0] + ux * t;
        const y = a[1] + uy * t;
        for (const side of [1, -1]) {
          const px = x - uy * offset * side;
          const py = y + ux * offset * side;
          // Le vie dei dati passano dritte negli incroci: niente alberi sull'asfalto di un'altra via.
          if (roadIndex.onOtherRoad(px, py, index, s.lontanoDaIncroci)) continue;
          const r = h2(Math.round(px), Math.round(py), 3);
          out.add(TREE.broadleaf, px, py, between(s.alti, r), tintOf(input.style, h2(Math.round(px), Math.round(py), 5)), r * 6.283);
        }
      }
      walked += len;
    }
  }
}

/** Cortili veri dei dati (anelli interni degli edifici): qualche albero dentro, lontano dai muri. */
export function courtyardTrees(input: TreeInput, out: Collector, buildings: Iterable<BuildingData>): void {
  const s = input.style.cortili;
  for (const b of buildings) {
    for (let k = 1; k < b.a.length; k++) {
      const ring = b.a[k]!;
      const area = Math.abs(signedArea(ring));
      if (area < s.minimoM2) continue;
      const wanted = Math.min(s.massimo, Math.floor(area / s.m2PerAlbero));
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of ring) [minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)];
      let placed = 0;
      for (let attempt = 0; attempt < wanted * 6 && placed < wanted; attempt++) {
        const x = minX + (maxX - minX) * patchHash(b.id, attempt * 2 + 101);
        const y = minY + (maxY - minY) * patchHash(b.id, attempt * 2 + 102);
        if (!insideRing([x, y], ring) || !clearOf(ring, x, y, s.daiMuri)) continue;
        const r = patchHash(b.id, attempt + 509);
        out.add(TREE.broadleaf, x, y, between(s.alti, r), tintOf(input.style, patchHash(b.id, attempt + 613)), r * 6.283);
        placed++;
      }
    }
  }
}

/** Il punto sta ad almeno `d` metri da ogni lato dell'anello. */
function clearOf(ring: readonly Pt[], x: number, y: number, d: number): boolean {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j]!;
    const [bx, by] = ring[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < d) return false;
  }
  return true;
}

/**
 * Le regole degli alberi pronte per i riquadri: viali e cortili calcolati subito (sono pochi),
 * uliveti, boschi e parchi un riquadro alla volta, quando serve.
 */
export class TreePlanner {
  /** Per cella della carta: 1 parco, 2 vicino a una strada (segnato riquadro per riquadro). */
  private readonly marks: Uint8Array;
  /** Viali e cortili già calcolati, per riquadro di arrivo. */
  private readonly fixed: Collector;
  /** Strade ed edifici con cortili che toccano ogni riquadro (dal loro rettangolo). */
  private readonly roadsOf = new Map<string, number[]>();
  private readonly courtsOf = new Map<string, BuildingData[]>();
  private readonly roadsDone = new Set<number>();
  private readonly courtsDone = new Set<number>();
  private readonly roadIndex: RoadIndex;
  constructor(private readonly input: TreeInput) {
    this.roadIndex = new RoadIndex(input.roads, input.roadStyle.larghezze, input.style.viali.lontanoDaIncroci);
    this.marks = new Uint8Array(input.crops.codes.length);
    paintRings(this.marks, input.crops.grid, input.parks, 1);
    this.fixed = new Collector(input.tile);
    // Lo stesso raggio di `markRoads` (con la mezza diagonale della cella): una via che segna celle
    // di un riquadro sta sempre nel suo elenco, qualunque riquadro si costruisca prima.
    const g = input.crops.grid;
    const pad = Math.max(...input.roadStyle.larghezze) / 2 + input.roadStyle.marciapiede + input.style.lontanoDaStrade + Math.hypot(g.stepX, g.stepY) / 2;
    input.roads.forEach((road, i) => this.index(this.roadsOf, road.l, pad, i));
    for (const b of input.buildings) if (b.a.length > 1) this.index(this.courtsOf, b.a[0]!, 0, b);
  }

  private index<T>(map: Map<string, T[]>, line: readonly Pt[], pad: number, item: T): void {
    const side = this.input.tile;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of line) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    for (let tx = Math.floor((x0 - pad) / side); tx <= Math.floor((x1 + pad) / side); tx++) {
      for (let ty = Math.floor((y0 - pad) / side); ty <= Math.floor((y1 + pad) / side); ty++) {
        const key = `${tx}:${ty}`;
        const list = map.get(key);
        if (list) list.push(item);
        else map.set(key, [item]);
      }
    }
  }

  /** I riquadri dove possono esserci alberi: quelli della carta, delle strade e dei cortili. */
  keys(): { key: string; bounds: Bounds }[] {
    const side = this.input.tile;
    const g = this.input.crops.grid;
    const keys = new Set<string>([...this.roadsOf.keys(), ...this.courtsOf.keys()]);
    const tx0 = Math.floor(g.x0 / side);
    const tx1 = Math.floor((g.x0 + g.stepX * (g.cols - 1)) / side);
    const ty0 = Math.floor((g.y0 - g.stepY * (g.rows - 1)) / side);
    const ty1 = Math.floor(g.y0 / side);
    for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) keys.add(`${tx}:${ty}`);
    return [...keys].sort().map((key) => {
      const [tx, ty] = key.split(':').map(Number) as [number, number];
      return { key, bounds: [tx * side, ty * side, (tx + 1) * side, (ty + 1) * side] as Bounds };
    });
  }

  /** Tutti gli alberi di un riquadro, in un colpo (per le prove). */
  tile(key: string): TreeTile {
    const steps = this.steps(key);
    let r = steps.next();
    while (!r.done) r = steps.next();
    return r.value;
  }

  /**
   * Gli alberi di un riquadro a piccoli passi: ogni `next()` fa un campo di ulivi o una fila di
   * boschi e parchi, così la costruzione si divide tra le immagini senza scatti.
   */
  *steps(key: string): Generator<void, TreeTile, void> {
    const side = this.input.tile;
    const [tx, ty] = key.split(':').map(Number) as [number, number];
    const out = new Collector(side);
    const bounds: Bounds = [tx * side, ty * side, (tx + 1) * side, (ty + 1) * side];
    // Strade del riquadro: segnate sulla carta, e i loro viali; poi i cortili.
    const roads = this.roadsOf.get(key) ?? [];
    for (let i = 0; i < roads.length; i += ROADS_PER_STEP) {
      const chunk = roads.slice(i, i + ROADS_PER_STEP);
      markRoads(this.marks, this.input.crops.grid, chunk.map((r) => this.input.roads[r]!), this.input.roadStyle.larghezze, this.input.style.lontanoDaStrade, 2, bounds);
      avenueTrees(this.input, this.fixed, chunk.filter((r) => !this.roadsDone.has(r)), this.roadIndex);
      for (const r of chunk) this.roadsDone.add(r);
      yield;
    }
    const courts = (this.courtsOf.get(key) ?? []).filter((b) => !this.courtsDone.has(b.id));
    for (let i = 0; i < courts.length; i += COURTS_PER_STEP) {
      const chunk = courts.slice(i, i + COURTS_PER_STEP);
      courtyardTrees(this.input, this.fixed, chunk);
      for (const b of chunk) this.courtsDone.add(b.id);
      yield;
    }
    const fixed = this.fixed.lists.get(key);
    if (fixed) for (const k of TREE_KINDS) for (let i = 0; i < fixed.trees[k].length; i += 5) out.add(k, ...(fixed.trees[k].slice(i, i + 5) as [number, number, number, number, number]));
    yield* this.olives(tx, ty, out);
    yield* this.scattered(tx, ty, out);
    const list = out.lists.get(key);
    const trees = { 0: new Float32Array(list?.trees[0] ?? []), 1: new Float32Array(list?.trees[1] ?? []), 2: new Float32Array(list?.trees[2] ?? []) } as Record<TreeKind, Float32Array>;
    return { key, bounds, trees, count: (trees[0].length + trees[1].length + trees[2].length) / 5 };
  }

  private codeAt(x: number, y: number): { code: number; mark: number } {
    const i = cellIndex(this.input.crops.grid, x, y);
    return i < 0 ? { code: 0, mark: 2 } : { code: this.input.crops.codes[i]!, mark: this.marks[i]! };
  }

  /** Uliveti a filari: ogni campo quadrato ha il suo orientamento, i filari restano dentro il campo. */
  private *olives(tx: number, ty: number, out: Collector): Generator<void, void, void> {
    const s = this.input.style.uliveti;
    const side = this.input.tile;
    const n = Math.round(side / s.campo);
    for (let fi = 0; fi < n; fi++) {
      for (let fj = 0; fj < n; fj++) {
        const fx = tx * side + fi * s.campo;
        const fy = ty * side + fj * s.campo;
        const fieldI = Math.round(fx / s.campo);
        const fieldJ = Math.round(fy / s.campo);
        // Prima un controllo veloce: il campo ha almeno un angolo o il centro a ulivi?
        const probe = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].some(([a, b]) => this.codeAt(fx + a! * s.campo, fy + b! * s.campo).code === CROP.olives);
        if (!probe) continue;
        yield;
        const angle = patchHash(fieldI, fieldJ * 3 + 7) * (Math.PI / 2);
        const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
        const cx = fx + s.campo / 2;
        const cy = fy + s.campo / 2;
        const half = Math.ceil((s.campo * 0.75) / s.passo);
        for (let i = -half; i <= half; i++) {
          for (let j = -half; j <= half; j++) {
            const jx = (patchHash(fieldI * 64 + i, fieldJ * 64 + j) - 0.5) * 2 * s.spostamento;
            const jy = (patchHash(fieldJ * 64 + j, fieldI * 64 + i + 9) - 0.5) * 2 * s.spostamento;
            const u = i * s.passo + jx;
            const v = j * s.passo + jy;
            const x = cx + u * ca - v * sa;
            const y = cy + u * sa + v * ca;
            if (x < fx || x >= fx + s.campo || y < fy || y >= fy + s.campo) continue;
            const here = this.codeAt(x, y);
            if (here.code !== CROP.olives || here.mark !== 0) continue;
            const r = patchHash(Math.round(x * 3), Math.round(y * 3));
            out.add(TREE.olive, x, y, between(s.alti, r), tintOf(this.input.style, patchHash(Math.round(y), Math.round(x))), r * 6.283);
          }
        }
      }
    }
  }

  /**
   * Boschi e parchi: una griglia spostata a caso fisso, pini e latifoglie misti. Ogni albero va al
   * riquadro dove cade dopo lo spostamento: si guardano anche le colonne vicine, così nessun albero
   * si perde o si ripete ai bordi.
   */
  private *scattered(tx: number, ty: number, out: Collector): Generator<void, void, void> {
    const side = this.input.tile;
    const { boschi, parchi } = this.input.style;
    for (const [rule, isWood] of [[boschi, true], [parchi, false]] as const) {
      const salt = isWood ? 0 : 50;
      const [i0, i1] = [Math.floor((tx * side) / rule.passo) - 1, Math.ceil(((tx + 1) * side) / rule.passo)];
      const [j0, j1] = [Math.floor((ty * side) / rule.passo) - 1, Math.ceil(((ty + 1) * side) / rule.passo)];
      for (let gi = i0; gi <= i1; gi++) {
        yield;
        for (let gj = j0; gj <= j1; gj++) {
          const x = (gi + 0.5) * rule.passo + (patchHash(gi, gj + salt) - 0.5) * 2 * rule.spostamento;
          const y = (gj + 0.5) * rule.passo + (patchHash(gj + 11, gi + salt) - 0.5) * 2 * rule.spostamento;
          if (Math.floor(x / side) !== tx || Math.floor(y / side) !== ty) continue;
          const here = this.codeAt(x, y);
          if (here.mark === 2) continue;
          if (isWood ? here.code !== CROP.woods || here.mark === 1 : here.mark !== 1) continue;
          const r = patchHash(gi * 5 + salt, gj * 3);
          const kind = patchHash(gj * 7, gi * 13 + salt) < rule.pini ? TREE.pine : TREE.broadleaf;
          out.add(kind, x, y, between(rule.alti, r), tintOf(this.input.style, patchHash(gi + salt, gj * 29)), r * 6.283);
        }
      }
    }
  }
}
