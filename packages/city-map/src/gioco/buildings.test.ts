import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { FACADE, PART, boundsDistance, buildTiles, convexHull, groupBuildings, lookOf, orientedBox, signedArea, synthesizedCourt, zoneOf, type BuildingData, type CityStyle, type ZoneMap } from './buildings.js';
import type { Pt } from './sea.js';
import { buildingMaterial, type FacadeStyle } from './building-mesh.js';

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
  const alone = (b: BuildingData) => buildTiles({ buildings: [b], zones, style: s, heightAt: (x) => x / 1000, tankColor: '#ffffff' })[0]!.buffers;
  /** Le quote dei vertici di una parte. */
  const heightsOf = (t: ReturnType<typeof alone>, part: number) => {
    const p = t.positions.view();
    const info = t.info.view();
    const out: number[] = [];
    for (let k = 0; k < p.length / 3; k++) if (info[4 * k] === part) out.push(p[3 * k + 1]!);
    return out;
  };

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
    const t = alone(buildings[0]!);
    const ys = [...t.positions.view()].filter((_, i) => i % 3 === 1);
    const base = 0.1; // il terreno di prova sale di 1 m per km: l'edificio 1 parte a 0,1 m
    expect(Math.min(...ys)).toBeCloseTo(base - s.misure.piedeSottoTerra, 5);
    // Edificio 1: tetto piano a 12 m sopra la base, parapetto sopra il tetto.
    const roofs = heightsOf(t, PART.roof);
    expect(Math.min(...roofs)).toBeCloseTo(base + 12, 5);
    expect(Math.max(...roofs)).toBeCloseTo(base + 12, 5);
    expect(Math.max(...heightsOf(t, PART.parapet))).toBeCloseTo(base + 12 + s.parapetto, 5);
  });

  it('le pareti esterne guardano fuori dall’edificio', () => {
    const t = alone(buildings[0]!);
    const p = t.positions.view();
    const n = t.normals.view();
    const info = t.info.view();
    let walls = 0;
    for (let k = 0; k < p.length / 3; k++) {
      if (info[4 * k] !== PART.wall) continue;
      walls++;
      // Il centro dell'edificio 1 è (115, 115), cioè z = −115 in three.
      expect((p[3 * k]! - 115) * n[3 * k]! + (p[3 * k + 2]! + 115) * n[3 * k + 2]!).toBeGreaterThan(0);
    }
    expect(walls).toBeGreaterThan(0);
  });

  it('nel Borgo un isolato largo senza cortili nei dati riceve la sua corte', () => {
    const t = alone(buildings[1]!);
    const p = t.positions.view();
    const n = t.normals.view();
    const info = t.info.view();
    let inward = 0;
    for (let k = 0; k < p.length / 3; k++) {
      if (info[4 * k] !== PART.wall) continue;
      // Centro (345, 345): le pareti della corte guardano verso il centro.
      if ((p[3 * k]! - 345) * n[3 * k]! + (p[3 * k + 2]! + 345) * n[3 * k + 2]! < 0) inward++;
    }
    expect(inward).toBeGreaterThan(0);
  });

  it('coppi solo sui tetti a padiglione: una sagoma a L con i coppi ha il tetto piano e il parapetto', () => {
    const ell: Pt[] = [
      [100, 100],
      [140, 100],
      [140, 110],
      [110, 110],
      [110, 140],
      [100, 140],
    ];
    const id = [...Array(200).keys()].find((i) => lookOf({ id: i, t: 'altro', a: [ell] }, zones, s).tiles)!;
    expect(id).toBeDefined();
    const parts = new Set([...alone({ id, t: 'altro', a: [ell] }).info.view()].filter((_, i) => i % 4 === 0));
    expect(parts.has(PART.tiles)).toBe(false);
    expect(parts.has(PART.parapet)).toBe(true);
  });

  it('il rettangolo del riquadro contiene gli edifici che escono dal riquadro', () => {
    const g = groupBuildings([{ id: 9, t: 'altro', a: [square(900, 100, 400)] }], 1000);
    expect(g[0]!.bounds).toEqual([900, 100, 1300, 500]);
    expect(boundsDistance(g[0]!.bounds, 1200, 300)).toBe(0);
    expect(boundsDistance(g[0]!.bounds, 1400, 500)).toBeCloseTo(100, 9);
    expect(boundsDistance(g[0]!.bounds, 1600, 900)).toBeCloseTo(500, 9);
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

/** Il testo degli shader dopo le sostituzioni. */
function shaderText(m: THREE.Material): string {
  const sh = {
    vertexShader: '#include <common>\n#include <begin_vertex>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
  };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
  return sh.vertexShader + sh.fragmentShader;
}

describe('shader degli edifici', () => {
  it('nessun segnaposto rimasto né numeri mancanti', () => {
    expect(shaderText(buildingMaterial(style as unknown as FacadeStyle))).not.toMatch(/\$\{|undefined|NaN/);
  });
});
