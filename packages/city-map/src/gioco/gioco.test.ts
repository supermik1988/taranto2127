import { describe, expect, it } from 'vitest';
import { borderBuffers, borderWidth } from './border.js';
import { ZOOM_IN, ZOOM_OUT, cameraPosition, clampTarget, dampingFactor, groundAxes, keyName, keyboardStep, targetLimits, type View } from './camera.js';
import { ARABLE_PATCH, cropColor, cropColors, dropShoreWater, patchHash } from './crops.js';
import { chooseDetail } from './detail.js';
import { gridOver, metersFromByte, seaMask, signedDistanceBytes } from './sea.js';
import { BEYOND_PLAY_AREA, DISTANCE_MAX, DISTANCE_MIN, GROUND_COLORS, SEABED, TILT_MAX, TILT_MIN } from './settings.js';
import { HeightGrid, TerrainMesh, decimetersFromRgba, meshAxis } from './terrain.js';

describe('terreno', () => {
  // 3 × 2 celle da 30 m: quote in decimetri.
  const grid = new HeightGrid({ x0: 0, y0: 30, stepX: 30, stepY: 30, cols: 3, rows: 2 }, Uint16Array.from([0, 100, 200, 300, 400, 500]));

  it('legge i decimetri da rosso e verde', () => {
    expect([...decimetersFromRgba(Uint8Array.from([1, 2, 9, 255, 0, 7, 0, 255]))]).toEqual([258, 7]);
  });

  it('interpola tra i centri delle celle e dà zero fuori', () => {
    expect(grid.at(0, 30)).toBe(0);
    expect(grid.at(60, 0)).toBe(50);
    expect(grid.at(15, 15)).toBeCloseTo((0 + 10 + 30 + 40) / 4, 9);
    expect(grid.at(-1, 15)).toBe(0);
    expect(grid.box).toEqual({ minX: 0, maxX: 60, minY: 0, maxY: 30 });
  });

  it('rifiuta quote che non riempiono la griglia', () => {
    expect(() => new HeightGrid({ x0: 0, y0: 0, stepX: 1, stepY: 1, cols: 2, rows: 2 }, new Uint16Array(3))).toThrow();
  });

  it('infittisce la maglia nelle zone interne senza saltarne l’inizio', () => {
    const axis = meshAxis(0, 1000, [200, 800], [430, 570], [30, 60, 150]);
    expect(axis[0]).toBe(0);
    expect(axis[axis.length - 1]).toBe(1000);
    expect(axis).toContain(200);
    expect(axis).toContain(430);
    const steps = axis.slice(1).map((v, i) => [axis[i]!, v - axis[i]!] as const);
    for (const [x, s] of steps) {
      if (x >= 430 && x < 570) expect(s).toBeLessThanOrEqual(30);
      else if (x >= 200 && x < 800) expect(s).toBeLessThanOrEqual(60);
      else expect(s).toBeLessThanOrEqual(150);
    }
  });

  it('la quota letta è quella dei triangoli disegnati, e il mare scende al fondale', () => {
    const mesh = new TerrainMesh([0, 10, 20], [0, 10], (x, y) => (x === 0 ? 0 : x + y));
    expect(mesh.heights[0]).toBe(SEABED);
    expect(mesh.heightAt(15, 5)).toBeCloseTo(20, 9); // tra (10,0)=10, (20,0)=20, (20,10)=30
    const { positions, indices } = mesh.buffers();
    expect(positions.length).toBe(6 * 3);
    expect(indices.length).toBe(2 * 6);
    // Tutti i triangoli guardano in alto: la normale ha y positiva.
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!].map((k) => [positions[3 * k]!, positions[3 * k + 1]!, positions[3 * k + 2]!]);
      const u = [b![0]! - a![0]!, b![1]! - a![1]!, b![2]! - a![2]!];
      const v = [c![0]! - a![0]!, c![1]! - a![1]!, c![2]! - a![2]!];
      expect(u[2]! * v[0]! - u[0]! * v[2]!).toBeGreaterThan(0);
    }
    expect(mesh.heightAt(-5, 5)).toBe(0);
  });
});

describe('mare', () => {
  const square: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const hole: [number, number][] = [[40, 40], [40, 60], [60, 60], [60, 40]];

  it('riempie il mare lasciando l’isola', () => {
    const g = gridOver({ minX: -20, minY: -20, maxX: 120, maxY: 120 }, 10);
    const m = seaMask(g, [[square, hole]]);
    const at = (x: number, y: number) => m[Math.floor((y - g.y0) / 10) * g.cols + Math.floor((x - g.x0) / 10)];
    expect(at(5, 5)).toBe(1);
    expect(at(50, 50)).toBe(0);
    expect(at(-10, 50)).toBe(0);
    expect(m.reduce((s, v) => s + v, 0)).toBe(100 - 4);
  });

  it('la distanza dalla riva cresce verso il largo e cambia segno a terra', () => {
    const g = gridOver({ minX: -100, minY: 0, maxX: 300, maxY: 10 }, 10);
    const m = seaMask(g, [[[[100, -50], [400, -50], [400, 50], [100, 50]]]]);
    const d = [...signedDistanceBytes(m, g, 254)].map(metersFromByte);
    const at = (x: number) => d[Math.floor((x - g.x0) / 10)]!;
    expect(at(105)).toBe(6); // 5 m arrotondati a 2 m
    expect(at(95)).toBe(-6);
    expect(at(155)).toBeCloseTo(56, -1);
    expect(at(45)).toBeCloseTo(-56, -1);
    expect(at(-95)).toBeLessThan(at(45));
    expect(Math.max(...d)).toBeLessThanOrEqual(254);
  });
});

describe('telecamera', () => {
  const play = { minX: -4000, minY: -4000, maxX: 4000, maxY: 4000 };
  const maps = { minX: -5000, minY: -9000, maxX: 9000, maxY: 5000 };
  const limits = targetLimits(play, maps);
  const base: View = { x: 0, y: 0, distance: 1000, tilt: 0.9, azimuth: 0 };

  it('il punto guardato resta nella zona più 1,5 km e 300 m dentro le mappe', () => {
    expect(limits).toEqual({ minX: -4700, maxX: 4000 + BEYOND_PLAY_AREA, minY: -4000 - BEYOND_PLAY_AREA, maxY: 4700 });
    expect(clampTarget(1e6, -1e6, limits)).toEqual([limits.maxX, limits.minY]);
  });

  it('con azimut zero si guarda a nord e la destra è a est', () => {
    const { forward, right } = groundAxes(0);
    expect(forward[0]).toBeCloseTo(0, 9);
    expect(forward[1]).toBeCloseTo(1, 9);
    expect(right).toEqual([1, 0]);
    const [x, h, z] = cameraPosition({ ...base, tilt: Math.PI / 2 }, 10);
    expect([x, h, z].map((v) => Math.round(v))).toEqual([0, 10, 1000]); // a sud del punto
  });

  it('W va avanti, D a destra, e la velocità è la stessa a ogni ritmo di immagini', () => {
    const w = keyboardStep(base, new Set(['KeyW']), 1, limits);
    expect(w.y).toBeCloseTo(900, 6);
    const d = keyboardStep(base, new Set(['KeyD', 'ShiftLeft']), 1, limits);
    expect(d.x).toBeCloseTo(2250, 6);
    let v = base;
    for (let i = 0; i < 10; i++) v = keyboardStep(v, new Set(['KeyQ']), 0.1, limits);
    expect(v.azimuth).toBeCloseTo(keyboardStep(base, new Set(['KeyQ']), 1, limits).azimuth, 9);
  });

  it('Q E ruotano, R F inclinano, + e − avvicinano, sempre nei limiti', () => {
    expect(keyboardStep(base, new Set(['KeyE']), 0.5, limits).azimuth).toBeLessThan(0);
    expect(keyboardStep(base, new Set(['KeyR']), 100, limits).tilt).toBe(TILT_MIN);
    expect(keyboardStep(base, new Set(['KeyF']), 100, limits).tilt).toBe(TILT_MAX);
    let near = base;
    for (let i = 0; i < 100; i++) near = keyboardStep(near, new Set(['Equal']), 0.1, limits);
    expect(near.distance).toBe(DISTANCE_MIN);
    expect(keyboardStep(base, new Set(['Minus']), 100, limits).distance).toBe(DISTANCE_MAX);
    expect(keyboardStep(base, new Set(['KeyW']), 100, limits).y).toBe(limits.maxY);
    expect(keyboardStep(base, new Set(), 1, limits)).toEqual(base);
  });

  it('+ e − valgono per carattere, su ogni tastiera (italiana: + sta su BracketRight, − su Slash)', () => {
    expect(keyName('BracketRight', '+')).toBe(ZOOM_IN);
    expect(keyName('Slash', '-')).toBe(ZOOM_OUT);
    expect(keyName('KeyW', 'w')).toBe('KeyW');
    expect(keyboardStep(base, new Set([ZOOM_IN]), 0.1, limits).distance).toBeLessThan(base.distance);
    expect(keyboardStep(base, new Set([ZOOM_OUT]), 0.1, limits).distance).toBeGreaterThan(base.distance);
  });

  it('lo smorzamento non dipende dalle immagini al secondo', () => {
    const after = (fps: number) => (1 - dampingFactor(1 / fps)) ** fps;
    expect(after(30)).toBeCloseTo(after(144), 9);
    expect(dampingFactor(1 / 60)).toBeCloseTo(0.12, 2);
  });
});

describe('confine e dettaglio', () => {
  it('la linea segue il rettangolo, sopra il terreno, con i metri percorsi', () => {
    const b = borderBuffers({ minX: 0, minY: 0, maxX: 100, maxY: 40 }, (x) => x / 10);
    const n = b.positions.length / 3;
    expect(b.sides.length).toBe(n * 3);
    expect(b.sides[b.sides.length - 1]).toBeCloseTo(280, 6);
    for (let k = 0; k < n; k++) expect(b.positions[3 * k + 1]).toBeCloseTo(b.positions[3 * k]! / 10 + 0.8, 5);
    expect(Math.max(...b.indices)).toBe(n - 1);
    expect(borderWidth(100)).toBe(1.5);
    expect(borderWidth(2000)).toBeCloseTo(9, 9);
  });

  it('il telefono ha il dettaglio leggero, e si può forzare', () => {
    expect(chooseDetail(true, null)).toBe('telefono');
    expect(chooseDetail(false, null)).toBe('pc');
    expect(chooseDetail(false, 'telefono')).toBe('telefono');
    expect(chooseDetail(true, 'xyz')).toBe('telefono');
  });
});

describe('colori delle colture', () => {
  const hex = ([r, g, b]: [number, number, number]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

  it('ogni classe ha il suo colore; mare e non classificato sono prato', () => {
    expect(hex(cropColor(2, 0, 0))).toBe(GROUND_COLORS.olives);
    expect(hex(cropColor(6, 0, 0))).toBe(GROUND_COLORS.built);
    expect(hex(cropColor(0, 0, 0))).toBe(GROUND_COLORS.meadow);
    expect(hex(cropColor(8, 0, 0))).toBe(GROUND_COLORS.meadow);
    expect(GROUND_COLORS.arable).toContain(hex(cropColor(1, 5, 5)));
  });

  it('i seminativi cambiano tinta per riquadri, sempre uguali', () => {
    expect(cropColor(1, 5, 5)).toEqual(cropColor(1, ARABLE_PATCH - 1, ARABLE_PATCH - 1));
    const tints = new Set<string>();
    for (let i = 0; i < 50; i++) tints.add(hex(cropColor(1, i * ARABLE_PATCH, 0)));
    expect(tints.size).toBe(3);
    expect(patchHash(3, -7)).toBe(patchHash(3, -7));
    expect(patchHash(3, -7)).toBeGreaterThanOrEqual(0);
    expect(patchHash(3, -7)).toBeLessThan(1);
  });

  it('la riga 0 della texture è a sud, e l’alfa segna il costruito', () => {
    // 2 colonne × 2 righe: a nord costruito e uliveti, a sud prato e serre.
    const g = { x0: 0, y0: 10, stepX: 10, stepY: 10, cols: 2, rows: 1 };
    const inIndustry = cropColors(Uint8Array.from([8, 8]), g, { uses: Uint8Array.from([1, 0]), built: '#010101', grey: '#808080', green: '#00ff00' });
    expect([...inIndustry.slice(0, 4)], 'piazzale in area industriale').toEqual([128, 128, 128, 0]);
    expect([...inIndustry.slice(4, 7)], 'non classificato altrove').toEqual(cropColor(8, 0, 0));
    const px = cropColors(Uint8Array.from([6, 2, 0, 3]), { x0: 0, y0: 10, stepX: 10, stepY: 10, cols: 2, rows: 2 });
    expect(hex([px[0]!, px[1]!, px[2]!])).toBe(GROUND_COLORS.meadow);
    expect(hex([px[4]!, px[5]!, px[6]!])).toBe(GROUND_COLORS.greenhouses);
    expect(hex([px[8]!, px[9]!, px[10]!])).toBe(GROUND_COLORS.built);
    expect([px[3], px[7], px[11], px[15]]).toEqual([0, 0, 255, 0]);
  });
});

describe('acque interne lungo la riva', () => {
  it('a terra vicino al mare diventano terreno, lontano restano, in mare non cambia niente', () => {
    const grid = { x0: 0, y0: 0, stepX: 10, stepY: 10, cols: 30, rows: 1 };
    const codes = new Uint8Array(30).fill(7);
    // Riva a x = 100: mare a ovest.
    const out = dropShoreWater(codes, grid, (x) => 100 - x, 40);
    expect(Array.from(out.slice(0, 10))).toEqual(Array(10).fill(8)); // in mare
    expect(out[13]).toBe(8); // a terra a 30 m
    expect(out[14]).toBe(8); // a 40 m: ancora dentro
    expect(out[15]).toBe(7); // a 50 m resta acqua
    expect(out[29]).toBe(7);
    expect(codes[13]).toBe(7); // la carta originale non cambia
  });
});
