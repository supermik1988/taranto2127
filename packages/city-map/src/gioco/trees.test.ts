import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import type { BuildingData } from './buildings.js';
import type { RoadData, RoadStyle } from './roads.js';
import type { CellGrid } from './terrain.js';
import { shownShare, shuffledOrder } from './tree-mesh.js';
import { TREE, TreePlanner, cellIndex, markRoads, type TreeInput, type TreeStyle } from './trees.js';

const ts = style.alberi as unknown as TreeStyle;
const rs = style.strade as unknown as RoadStyle;
const SIDE = style.alberi.riquadro;

/** Una carta di 10 m su 4 × 4 km, centrata sullo zero, tutta con lo stesso codice. */
function cropsOf(code: number, origin = 1995): { codes: Uint8Array; grid: CellGrid } {
  const grid: CellGrid = { x0: -origin, y0: origin, stepX: 10, stepY: 10, cols: 400, rows: 400 };
  return { codes: new Uint8Array(grid.cols * grid.rows).fill(code), grid };
}

function input(over: Partial<TreeInput>): TreeInput {
  return { crops: cropsOf(8), parks: [], roads: [], buildings: [], style: ts, roadStyle: rs, urban: () => true, tile: SIDE, ...over };
}

const all = (p: TreePlanner) => p.keys().map((k) => p.tile(k.key));
const xy = (a: Float32Array) => Array.from({ length: a.length / 5 }, (_, i) => [a[5 * i]!, a[5 * i + 1]!] as const);

describe('alberi', () => {
  it('trova la cella di un punto e niente fuori dalla carta', () => {
    const g = cropsOf(0).grid;
    expect(cellIndex(g, -1995, 1995)).toBe(0);
    expect(cellIndex(g, -1985, 1995)).toBe(1);
    expect(cellIndex(g, -1995, 1985)).toBe(400);
    expect(cellIndex(g, -3000, 0)).toBe(-1);
  });

  it('segna le celle vicine alle strade, non quelle lontane', () => {
    const { codes, grid } = cropsOf(0);
    const road: RoadData = { c: 3, l: [[-500, 5], [500, 5]] };
    markRoads(codes, grid, [road], rs.larghezze, 3, 2);
    expect(codes[cellIndex(grid, 0, 5)]).toBe(2);
    expect(codes[cellIndex(grid, 0, 15)]).toBe(2); // la cella arriva a 10 m dall'asse: entro 3 m dal bordo
    expect(codes[cellIndex(grid, 0, 25)]).toBe(0);
    expect(codes[cellIndex(grid, 0, 45)]).toBe(0);
  });

  it('negli uliveti mette ulivi a sesto regolare, nessun altro albero', () => {
    const p = new TreePlanner(input({ crops: cropsOf(2) }));
    const tiles = all(p);
    const olives = tiles.reduce((n, t) => n + t.trees[TREE.olive].length / 5, 0);
    const others = tiles.reduce((n, t) => n + (t.trees[TREE.pine].length + t.trees[TREE.broadleaf].length) / 5, 0);
    // 16 km² a un albero ogni passo² (meno i bordi dei campi).
    const expected = (4000 * 4000) / (ts.uliveti.passo * ts.uliveti.passo);
    expect(olives).toBeGreaterThan(expected * 0.8);
    expect(olives).toBeLessThan(expected * 1.05);
    expect(others).toBe(0);
    // Dentro un campo due ulivi non stanno mai a meno di metà sesto (tra campi i filari cambiano verso).
    const pts = tiles.flatMap((t) => xy(t.trees[TREE.olive])).filter(([x, y]) => x > -1000 && x < -875 && y > -1000 && y < -875);
    expect(pts.length).toBeGreaterThan(100);
    let nearest = Infinity;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) nearest = Math.min(nearest, Math.hypot(pts[i]![0] - pts[j]![0], pts[i]![1] - pts[j]![1]));
    expect(nearest).toBeGreaterThan(ts.uliveti.passo / 2);
  });

  it('nessun albero di campagna a meno di «lontanoDaStrade» metri dal bordo delle strade', () => {
    const road: RoadData = { c: 3, l: [[-1900, 0], [1900, 0]] };
    for (const code of [2, 5]) {
      const p = new TreePlanner(input({ crops: cropsOf(code), roads: [road], urban: () => false }));
      let onRoad = 0;
      for (const t of all(p)) for (const k of [TREE.olive, TREE.pine, TREE.broadleaf]) for (const [x, y] of xy(t.trees[k])) if (Math.abs(x) < 1890 && Math.abs(y) < rs.larghezze[3]! / 2 + ts.lontanoDaStrade) onRoad++;
      expect(onRoad).toBe(0);
    }
  });

  it('nei boschi pini e latifoglie misti, nei parchi solo dentro il parco', () => {
    const woods = all(new TreePlanner(input({ crops: cropsOf(5) })));
    const pines = woods.reduce((n, t) => n + t.trees[TREE.pine].length, 0);
    const broad = woods.reduce((n, t) => n + t.trees[TREE.broadleaf].length, 0);
    expect(pines / (pines + broad)).toBeCloseTo(ts.boschi.pini, 1);
    const park = [[0, 0], [300, 0], [300, 200], [0, 200]] as [number, number][];
    const parks = all(new TreePlanner(input({ parks: [park] })));
    const pts = parks.flatMap((t) => [...xy(t.trees[TREE.pine]), ...xy(t.trees[TREE.broadleaf])]);
    expect(pts.length).toBeGreaterThan((300 * 200) / ts.parchi.passo ** 2 / 2);
    for (const [x, y] of pts) expect(x > -10 && x < 310 && y > -10 && y < 210).toBe(true);
  });

  it('viali sui marciapiedi delle vie di città, lontani dai lampioni', () => {
    const roads: RoadData[] = Array.from({ length: 20 }, (_, i) => ({ c: 3, l: [[-800, i * 50], [800, i * 50]] }));
    const p = new TreePlanner(input({ roads }));
    const trees = all(p).flatMap((t) => xy(t.trees[TREE.broadleaf]));
    expect(trees.length).toBeGreaterThan(0);
    const offset = rs.larghezze[3]! / 2 + rs.marciapiede * ts.viali.posto;
    for (const [x, y] of trees) {
      const d = Math.abs(y - Math.round(y / 50) * 50);
      expect(d).toBeCloseTo(offset, 3);
      expect(x).toBeGreaterThanOrEqual(-800 + ts.viali.margine - 1e-3);
      expect(x).toBeLessThanOrEqual(800 - ts.viali.margine + 1e-3);
      // I lampioni stanno a metà di ogni tratto di `lampioniOgni` metri dall'inizio della via.
      const phase = (((x + 800 - rs.lampioniOgni / 2) % rs.lampioniOgni) + rs.lampioniOgni) % rs.lampioniOgni;
      expect(Math.min(phase, rs.lampioniOgni - phase)).toBeGreaterThanOrEqual(ts.viali.ogni / 2 - 1e-3);
    }
    // Solo una parte delle vie è alberata; in campagna nessuna.
    const lined = new Set(trees.map(([, y]) => Math.round(y / 50)));
    expect(lined.size).toBeGreaterThan(2);
    expect(lined.size).toBeLessThan(20);
    expect(all(new TreePlanner(input({ roads, urban: () => false }))).every((t) => t.count === 0)).toBe(true);
  });

  it('nei cortili grandi qualche albero lontano dai muri, in quelli piccoli nessuno', () => {
    const outer = [[0, 0], [60, 0], [60, 60], [0, 60]] as [number, number][];
    const court = [[15, 15], [15, 45], [45, 45], [45, 15]] as [number, number][];
    const tiny = [[25, 25], [25, 32], [32, 32], [32, 25]] as [number, number][];
    const big: BuildingData = { id: 7, t: 'apartments', a: [outer, court] };
    const small: BuildingData = { id: 8, t: 'apartments', a: [outer.map(([x, y]) => [x + 200, y] as [number, number]), tiny.map(([x, y]) => [x + 200, y] as [number, number])] };
    const trees = all(new TreePlanner(input({ buildings: [big, small] }))).flatMap((t) => xy(t.trees[TREE.broadleaf]));
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.length).toBeLessThanOrEqual(ts.cortili.massimo);
    for (const [x, y] of trees) {
      expect(x).toBeGreaterThanOrEqual(18);
      expect(x).toBeLessThanOrEqual(42);
      expect(y).toBeGreaterThanOrEqual(18);
      expect(y).toBeLessThanOrEqual(42);
    }
  });

  it('a ogni apertura gli stessi alberi', () => {
    const a = all(new TreePlanner(input({ crops: cropsOf(5) })));
    const b = all(new TreePlanner(input({ crops: cropsOf(5) })));
    expect(a.map((t) => t.count)).toEqual(b.map((t) => t.count));
    expect(Array.from(a[1]!.trees[TREE.pine].slice(0, 50))).toEqual(Array.from(b[1]!.trees[TREE.pine].slice(0, 50)));
  });

  it('stessi alberi anche costruendo i riquadri in un altro ordine (la telecamera può arrivare da ogni parte)', () => {
    const roads: RoadData[] = Array.from({ length: 8 }, (_, i) => ({ c: 3, l: [[-1900, -1500 + i * 400], [1900, -1500 + i * 400]] }));
    // Vie grandi appena fuori dal bordo di un riquadro (a 13-15 m): segnano celle del vicino.
    for (const off of [13, 14, 15]) roads.push({ c: 1, l: [[1000 + off, -1900], [1000 + off, 1900]] }, { c: 1, l: [[-1900, -off], [1900, -off]] });
    const park = [[-300, -300], [300, -300], [300, 300], [-300, 300]] as [number, number][];
    // Centri delle celle a 1 m dai bordi dei riquadri, come può capitare nella carta vera.
    const make = () => new TreePlanner(input({ crops: cropsOf(5, 1999), roads, parks: [park] }));
    const a = make();
    const b = make();
    const keys = a.keys().map((k) => k.key);
    const forward = new Map(keys.map((k) => [k, a.tile(k)]));
    for (const k of [...keys].reverse()) {
      const t = b.tile(k);
      const f = forward.get(k)!;
      for (const kind of [TREE.olive, TREE.pine, TREE.broadleaf]) expect(Array.from(t.trees[kind])).toEqual(Array.from(f.trees[kind]));
    }
  });

  it('boschi e parchi: nessun albero perso o ripetuto ai bordi dei riquadri', () => {
    const p = new TreePlanner(input({ crops: cropsOf(5) }));
    const pts = all(p).flatMap((t) => [...xy(t.trees[TREE.pine]), ...xy(t.trees[TREE.broadleaf])]);
    const keys = new Set(pts.map(([x, y]) => `${x.toFixed(2)}:${y.toFixed(2)}`));
    expect(keys.size).toBe(pts.length);
    // Una cella della griglia per albero, tranne quelle con il punto fuori dalla carta.
    const cells = (4000 / ts.boschi.passo) ** 2;
    expect(pts.length).toBeGreaterThan(cells * 0.97);
  });
});

describe('alberi da lontano', () => {
  it('la quota disegnata è piena da vicino, scende fino a «lontani» e poi è zero', () => {
    const r = { pieni: 100, finoA: 1100, ombre: 0 };
    expect(shownShare(50, r, 0.2)).toBe(1);
    expect(shownShare(600, r, 0.2)).toBeCloseTo(0.6);
    expect(shownShare(1099, r, 0.2)).toBeCloseTo(0.2, 2);
    expect(shownShare(1100, r, 0.2)).toBe(0);
  });

  it('l\'ordine mescolato contiene ogni albero una volta, sempre lo stesso per lo stesso riquadro', () => {
    const o = shuffledOrder(1000, '3:-2:0');
    expect(new Set(o).size).toBe(1000);
    expect(Math.max(...o)).toBe(999);
    expect(Array.from(shuffledOrder(1000, '3:-2:0'))).toEqual(Array.from(o));
    expect(Array.from(shuffledOrder(1000, '4:-2:0'))).not.toEqual(Array.from(o));
    // La prima parte è sparsa: il primo decimo prende indici da tutto l'elenco.
    const first = Array.from(o.slice(0, 100));
    expect(first.filter((i) => i < 500).length).toBeGreaterThan(30);
    expect(first.filter((i) => i >= 500).length).toBeGreaterThan(30);
  });
});
