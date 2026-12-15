import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { FACADE, PART, buildTiles, convexHull, lookOf, orientedBox, signedArea, synthesizedCourt, zoneOf, type BuildingData, type CityStyle, type ZoneMap } from './buildings.js';
import type { Pt } from './sea.js';

// Riquadri da 1 km nelle prove: i conti restano semplici qualunque sia il valore nei dati.
const s = { ...(style as unknown as CityStyle), riquadro: 1000 };
const square = (x: number, y: number, side: number): Pt[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
];
const zones: ZoneMap = {
  quarters: { borgo: square(0, 0, 1000), tamburi: square(-2000, 0, 1000) },
  places: [{ nome: 'Talsano', tipo: 'town', x: 5000, y: 5000 }],
  industrial: [square(10_000, 0, 1000)],
};

describe('zone e aspetto', () => {
  it('quartiere del plastico, poi centro abitato entro il raggio, poi campagna', () => {
    expect(zoneOf([500, 500], zones, s)).toBe('borgo');
    expect(zoneOf([-1500, 500], zones, s)).toBe('tamburi');
    expect(zoneOf([5500, 5500], zones, s)).toBe('periferia');
    expect(zoneOf([20_000, 20_000], zones, s)).toBe('campagna');
  });

  it('l’altezza del censimento vince sulla stima della zona; la stima per tipo no', () => {
    const b: BuildingData = { id: 7, t: 'altro', h: 21, m: 'c', a: [square(100, 100, 20)] };
    expect(lookOf(b, zones, s).height).toBe(21);
    const guess = lookOf({ ...b, m: 't', h: 6.4 }, zones, s);
    expect(guess.height).toBeGreaterThanOrEqual(3 * s.pianoOttocento); // nel Borgo, almeno tre piani alti
  });

  it('nel Borgo i palazzi bassi sono ottocenteschi, nelle aree industriali gli edifici sono capannoni', () => {
    const palazzo = lookOf({ id: 3, t: 'altro', a: [square(100, 100, 30)] }, zones, s);
    expect(palazzo.facade).toBe(FACADE.palazzo);
    expect(palazzo.floor).toBe(s.pianoOttocento);
    const shed = lookOf({ id: 3, t: 'altro', a: [square(10_100, 100, 30)] }, zones, s);
    expect(shed.shed).toBe(true);
    expect(lookOf({ id: 4, t: 'industriale', a: [square(20_000, 20_000, 30)] }, zones, s).shed).toBe(true);
  });

  it('lo stesso edificio ha sempre lo stesso aspetto', () => {
    const b: BuildingData = { id: 123, t: 'altro', a: [square(-1900, 100, 25)] };
    expect(lookOf(b, zones, s)).toEqual(lookOf(b, zones, s));
  });
});

describe('forme', () => {
  it('inviluppo e rettangolo orientato di un quadrato ruotato', () => {
    const d: Pt[] = [
      [0, -10],
      [10, 0],
      [0, 10],
      [-10, 0],
      [0, 0],
    ];
    const hull = convexHull(d);
    expect(hull).toHaveLength(4);
    expect(signedArea(hull)).toBeCloseTo(200, 6);
    const b = orientedBox(hull);
    expect(4 * b.hu * b.hv).toBeCloseTo(200, 6);
  });

  it('isolato a corte solo se largo e quasi convesso', () => {
    const big = synthesizedCourt(square(0, 0, 80), s);
    expect(big).not.toBeNull();
    expect(signedArea(big!.court)).toBeCloseTo((80 - 2 * s.corti.rientro) ** 2, 3);
    expect(synthesizedCourt(square(0, 0, 30), s)).toBeNull();
    const ell: Pt[] = [
      [0, 0],
      [80, 0],
      [80, 10],
      [10, 10],
      [10, 80],
      [0, 80],
    ];
    expect(synthesizedCourt(ell, s)).toBeNull();
  });
});

describe('geometria', () => {
  const buildings: BuildingData[] = [
    { id: 1, t: 'altro', h: 12, m: 'c', a: [square(100, 100, 30)] },
    { id: 2, t: 'altro', a: [square(300, 300, 90)] }, // Borgo, largo: corte costruita
    { id: 3, t: 'altro', a: [square(500, 100, 40), [...square(510, 110, 20)].reverse() as Pt[]] }, // corte dai dati
    { id: 4, t: 'industriale', a: [square(-1500, 500, 50)] },
    { id: 5, t: 'altro', a: [square(1500, 100, 20)] }, // altro riquadro
  ];
  const tiles = buildTiles({ buildings, zones, style: s, heightAt: (x) => x / 1000, tankColor: '#ffffff' });

  it('raccoglie gli edifici nel riquadro del primo vertice', () => {
    expect(tiles.map((t) => t.key)).toEqual(['-2:0', '0:0', '1:0']);
    expect(tiles.find((t) => t.key === '0:0')!.buildings).toBe(3);
  });

  it('ogni triangolo è girato come la sua normale (si vede dal lato giusto)', () => {
    let bad = 0;
    let total = 0;
    for (const t of tiles) {
      const p = t.buffers.positions.view();
      const n = t.buffers.normals.view();
      expect(p.length % 9).toBe(0);
      for (let k = 0; k < p.length; k += 9) {
        const u = [p[k + 3]! - p[k]!, p[k + 4]! - p[k + 1]!, p[k + 5]! - p[k + 2]!];
        const v = [p[k + 6]! - p[k]!, p[k + 7]! - p[k + 1]!, p[k + 8]! - p[k + 2]!];
        const g = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        const len = Math.hypot(g[0]!, g[1]!, g[2]!);
        if (len < 1e-9) continue;
        total++;
        if ((g[0]! * n[k]! + g[1]! * n[k + 1]! + g[2]! * n[k + 2]!) / len < 0.99) bad++;
      }
    }
    expect(total).toBeGreaterThan(100);
    expect(bad).toBe(0);
  });

  it('le pareti partono sotto il terreno e il corpo è alto quanto dice l’aspetto', () => {
    const t = tiles.find((x) => x.key === '0:0')!;
    const ys = [...t.buffers.positions.view()].filter((_, i) => i % 3 === 1);
    const base = 0.1; // il terreno di prova sale di 1 m per km: l'edificio 1 parte a 0,1 m
    expect(Math.min(...ys)).toBeCloseTo(base - 1.5, 6);
    // edificio 1: tetto a 12 m sopra la base più basso, più il parapetto
    const parts = [...t.buffers.info.view()].filter((_, i) => i % 4 === 0);
    expect(parts).toContain(PART.parapet);
    expect(parts).toContain(PART.roof);
  });

  it('i capannoni hanno il tetto da capannone e nessun parapetto', () => {
    const t = tiles.find((x) => x.key === '-2:0')!;
    const parts = new Set([...t.buffers.info.view()].filter((_, i) => i % 4 === 0));
    expect(parts.has(PART.shedRoof)).toBe(true);
    expect(parts.has(PART.parapet)).toBe(false);
  });

  it('stessi dati, stessa geometria', () => {
    const again = buildTiles({ buildings, zones, style: s, heightAt: (x) => x / 1000, tankColor: '#ffffff' });
    expect(again.map((t) => [...t.buffers.positions.view()])).toEqual(tiles.map((t) => [...t.buffers.positions.view()]));
  });
});
