/** Prove dei pezzi dello script: PNG, proiezioni, geometria, griglie, terreno nudo. */
import { describe, expect, it } from 'vitest';
import { orient, piecesInside, roundRing, signedArea } from './geometry.js';
import { decodePng, encodePng, readHeader } from './png.js';
import { ANALYST, GAME, SCALE_X, analystToGame, fromLatLon } from './projection.js';
import { bareEarth, fillRings, type Grid, keepRealWater } from './raster.js';

describe('PNG', () => {
  it('rilegge quello che scrive, in grigi e in RGB', () => {
    const gray = Uint8Array.from({ length: 7 * 5 }, (_, i) => (i * 37) % 256);
    const g = decodePng(encodePng(7, 5, 1, gray));
    expect([g.width, g.height, g.channels, g.depth]).toEqual([7, 5, 1, 8]);
    expect(Array.from(g.samples)).toEqual(Array.from(gray));
    const rgb = Uint8Array.from({ length: 4 * 3 * 3 }, (_, i) => (i * 91 + 7) % 256);
    const c = decodePng(encodePng(4, 3, 3, rgb));
    expect(c.channels).toBe(3);
    expect(Array.from(c.samples)).toEqual(Array.from(rgb));
    expect(readHeader(encodePng(4, 3, 3, rgb))).toMatchObject({ width: 4, height: 3, depth: 8, colorType: 2 });
  });

  it('rifiuta dati della misura sbagliata', () => {
    expect(() => encodePng(2, 2, 1, new Uint8Array(3))).toThrow();
  });
});

describe('proiezioni', () => {
  it('il centro del plastico è lo zero del gioco e gli altri punti si spostano di poco', () => {
    expect(fromLatLon(GAME.lat0, GAME.lon0, GAME)).toEqual([0, 0]);
    const [x, y] = analystToGame(fromLatLon(GAME.lat0, GAME.lon0, ANALYST));
    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(Math.abs(y)).toBeLessThan(1e-6);
    expect(SCALE_X).toBeGreaterThan(1.0001);
    expect(SCALE_X).toBeLessThan(1.0003);
  });
});

describe('geometria', () => {
  const square: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];

  it('area positiva in senso antiorario, e orient la rispetta', () => {
    expect(signedArea(square)).toBe(100);
    expect(signedArea(orient(square, false))).toBe(-100);
    expect(orient(square, true)).toBe(square);
  });

  it('arrotonda togliendo doppioni e la chiusura', () => {
    expect(roundRing([[0.2, 0.1], [0.4, 0], [5, 0], [5, 5], [0, 0]])).toEqual([[0, 0], [5, 0], [5, 5]]);
  });

  it('tiene i pezzi dentro il rettangolo con il punto di confine', () => {
    const r = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
    expect(piecesInside([[-5, 5], [5, 5], [15, 5], [20, 5]], r)).toEqual([[[-5, 5], [5, 5], [15, 5]]]);
    expect(piecesInside([[-5, 5], [-1, 5]], r)).toEqual([]);
  });

  it('tiene il tratto con i due capi fuori che taglia un angolo del rettangolo', () => {
    const r = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
    expect(piecesInside([[-2, 5], [5, -2]], r)).toEqual([[[-2, 5], [5, -2]]]);
    expect(piecesInside([[-1, 2], [2, -1], [3, -5]], r)).toEqual([[[-1, 2], [2, -1]]]);
    expect(piecesInside([[-5, 1], [1, -5]], r)).toEqual([]);
  });
});

describe('griglie', () => {
  const grid: Grid = { cols: 10, rows: 10, x0: 0.5, y0: 9.5, step: 1 };

  it('riempie un quadrato lasciando vuoto il buco', () => {
    const outer: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const hole: [number, number][] = [[3, 3], [3, 7], [7, 7], [7, 3]];
    const m = fillRings(grid, [outer, hole]);
    expect(m.reduce((s, v) => s + v, 0)).toBe(100 - 16);
    expect(m[5 * 10 + 5]).toBe(0);
    expect(m[0]).toBe(1);
  });

  it('il terreno nudo toglie un edificio, lascia il pendio e tiene il mare a zero', () => {
    const big: Grid = { cols: 40, rows: 40, x0: 0, y0: 0, step: 30 };
    const land = new Uint8Array(40 * 40).fill(1);
    for (let r = 0; r < 40; r++) land[r * 40] = 0; // la prima colonna è mare
    const surface = Float64Array.from({ length: 40 * 40 }, (_, i) => 10 + (i % 40) * 0.5);
    surface[20 * 40 + 20] = 60; // un palazzo di 50 m
    const bare = bareEarth(surface, land, big, { openingCells: 9, maxAboveSurface: 0.5, landFloor: 0.3, edgeStart: 0, edgeWidth: 1 });
    expect(bare[20 * 40]).toBe(0);
    expect(bare[20 * 40 + 20]).toBeLessThan(25);
    expect(bare[20 * 40 + 30]!).toBeGreaterThan(bare[20 * 40 + 10]!);
    for (let i = 0; i < bare.length; i++) if (land[i]) expect(bare[i]).toBeGreaterThanOrEqual(0.3);
  });

  it('il fondo di una gravina stretta non sale oltre 0,5 m sopra la superficie', () => {
    const big: Grid = { cols: 40, rows: 40, x0: 0, y0: 0, step: 30 };
    const land = new Uint8Array(40 * 40).fill(1);
    const surface = new Float64Array(40 * 40).fill(30);
    for (let r = 0; r < 40; r++) surface[r * 40 + 20] = 5; // una gravina larga una cella
    const o = { openingCells: 9, maxAboveSurface: 0.5, landFloor: 0.3, edgeStart: 0, edgeWidth: 1 };
    const bare = bareEarth(surface, land, big, o);
    for (let i = 0; i < bare.length; i++) expect(bare[i]!).toBeLessThanOrEqual(surface[i]! + 0.5 + 1e-9);
    expect(bare[20 * 40 + 20]).toBeCloseTo(5.5, 6);
  });
});

describe('acqua interna solo dove c\'è davvero', () => {
  const grid = { cols: 8, rows: 5, x0: 5, y0: 45, step: 10 };
  const W = 7;
  const square = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  it('tiene le celle dello specchio e quelle accanto, toglie le altre, non tocca le altre classi', () => {
    const codes = new Uint8Array(40).fill(W);
    codes[0] = 2;
    const out = keepRealWater(codes, grid, [[square(0, 0, 20, 20)]], W, 8);
    const kept = [...out].flatMap((v, k) => (v === W ? [[k % 8, Math.floor(k / 8)]] : []));
    expect(kept).toEqual([[0, 2], [1, 2], [2, 2], [0, 3], [1, 3], [2, 3], [0, 4], [1, 4], [2, 4]]);
    expect(out[0]).toBe(2);
    expect(out[7]).toBe(8);
  });

  it('due specchi sovrapposti non si annullano', () => {
    const body = [square(0, 0, 80, 50)];
    expect([...keepRealWater(new Uint8Array(40).fill(W), grid, [body, body], W, 8)].every((v) => v === W)).toBe(true);
  });
});
