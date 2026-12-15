import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { STRIP, addRibbon, buildRoads, densify, emptyRibbons, junctions, lampPoints, pieces, type RoadStyle } from './roads.js';
import type { Pt } from './sea.js';
import { createStreets, type StreetColors } from './street-mesh.js';
import { buildWaterfront, urbanStretches, type WaterfrontStyle } from './waterfront.js';

const rs = style.strade as unknown as RoadStyle;

/** Quanti triangoli sono girati al contrario rispetto all'alto (o alla normale data). */
function upsideDown(pos: number[], idx: number[] | null, normals?: number[]): number {
  let bad = 0;
  const n = idx ? idx.length : pos.length / 3;
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => (idx ? idx[t + k]! : t + k));
    const p = v.map((i) => [pos[3 * i]!, pos[3 * i + 1]!, pos[3 * i + 2]!]);
    const u = [p[1]![0]! - p[0]![0]!, p[1]![1]! - p[0]![1]!, p[1]![2]! - p[0]![2]!];
    const w = [p[2]![0]! - p[0]![0]!, p[2]![1]! - p[0]![1]!, p[2]![2]! - p[0]![2]!];
    const g = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const ref = normals ? [normals[3 * v[0]!]!, normals[3 * v[0]! + 1]!, normals[3 * v[0]! + 2]!] : [0, 1, 0];
    if (g[0]! * ref[0]! + g[1]! * ref[1]! + g[2]! * ref[2]! <= 0) bad++;
  }
  return bad;
}

describe('strade', () => {
  it('infittisce le linee', () => {
    const d = densify(
      [
        [0, 0],
        [100, 0],
      ],
      15,
    );
    expect(d[0]).toEqual([0, 0]);
    expect(d[d.length - 1]).toEqual([100, 0]);
    expect(d.length).toBe(8);
  });

  it('il nastro è largo quanto chiesto, sopra il suolo, e guarda in alto anche nelle curve', () => {
    const out = emptyRibbons();
    const line: Pt[] = [
      [0, 0],
      [50, 0],
      [80, 40],
      [60, 90],
    ];
    addRibbon(out, line, () => 2, { from: -3, to: 3, lift: 0.2, kind: STRIP.asphalt, roadClass: 3, junctionStart: true, junctionEnd: false, bridge: false });
    expect(out.positions.length / 3).toBe(8);
    expect(Math.hypot(out.positions[0]! - out.positions[3]!, out.positions[2]! - out.positions[5]!)).toBeCloseTo(6, 6);
    for (let i = 1; i < out.positions.length; i += 3) expect(out.positions[i]).toBeCloseTo(2.2, 9);
    expect(upsideDown(out.positions, out.indices)).toBe(0);
    expect(out.kind.slice(0, 4)).toEqual([STRIP.asphalt, 3, 1, 0]);
    expect(out.strip[out.strip.length - 1]).toBeCloseTo(0, 6); // metri mancanti alla fine
  });

  it('un ponte non scende sotto la retta tra i capi', () => {
    const out = emptyRibbons();
    addRibbon(
      out,
      [
        [0, 0],
        [100, 0],
      ],
      (x) => (x < 1 || x > 99 ? 10 : -6),
      { from: -2, to: 2, lift: 0, kind: STRIP.asphalt, roadClass: 2, junctionStart: false, junctionEnd: false, bridge: true },
    );
    for (let i = 1; i < out.positions.length; i += 3) expect(out.positions[i]).toBeGreaterThanOrEqual(10 - 1e-9);
  });

  it('gli incroci sono i punti condivisi da almeno due strade', () => {
    const j = junctions([
      { c: 3, l: [[0, 0], [10, 0]] },
      { c: 3, l: [[10, 0], [10, 10]] },
      { c: 3, l: [[50, 50], [60, 50]] },
    ]);
    expect([...j]).toEqual(['10,0']);
  });

  it('i lampioni si alternano ai due lati, alla distanza chiesta', () => {
    const lamps = lampPoints(
      [
        [0, 0],
        [100, 0],
      ],
      5,
      32,
    );
    expect(lamps.map((l) => Math.round(l.x))).toEqual([16, 48, 80]);
    expect(lamps.map((l) => Math.sign(l.y))).toEqual([1, -1, 1]);
  });

  it('marciapiedi e lampioni solo in città, mai sui ponti', () => {
    const tiles = buildRoads({
      roads: [
        { c: 3, l: [[10, 10], [300, 10]] },
        { c: 3, l: [[2010, 10], [2300, 10]] },
        { c: 2, p: 1, l: [[10, 500], [300, 500]] },
      ],
      rails: [{ l: [[10, 800], [300, 800]] }],
      style: rs,
      heightAt: () => 1,
      urban: (x) => x < 1000,
      tile: 1000,
    });
    const town = tiles.find((t) => t.key === '0:0')!;
    const country = tiles.find((t) => t.key === '2:0')!;
    const kinds = (t: typeof town) => new Set([...t.ribbons.kind, ...t.sidewalks.kind].filter((_, i) => i % 4 === 0));
    expect(kinds(town)).toEqual(new Set([STRIP.asphalt, STRIP.sidewalk, STRIP.rail]));
    expect(new Set(town.sidewalks.kind.filter((_, i) => i % 4 === 0))).toEqual(new Set([STRIP.sidewalk]));
    expect(kinds(country)).toEqual(new Set([STRIP.asphalt]));
    expect(town.lamps.length).toBe(9);
    expect(country.lamps.length).toBe(0);
    for (const t of tiles) {
      expect(upsideDown(t.ribbons.positions, t.ribbons.indices)).toBe(0);
      expect(upsideDown(t.sidewalks.positions, t.sidewalks.indices)).toBe(0);
    }
  });
});

describe('strade a riquadri', () => {
  it('una linea lunga si divide tra i riquadri che attraversa', () => {
    const line = densify([[100, 10], [2900, 10]], 15);
    const p = pieces(line, (x, y) => `${Math.floor(x / 1000)}:${Math.floor(y / 1000)}`);
    expect(p.map((x) => x.key)).toEqual(['0:0', '1:0', '2:0']);
    // I pezzi si toccano: l'ultimo punto di uno è il primo del successivo.
    expect(p[0]!.range[0]).toBe(0);
    expect(p[1]!.range[0]).toBe(p[0]!.range[1]);
    expect(p[2]!.range[1]).toBe(line.length - 1);
  });

  it('strade, marciapiedi e lampioni stanno nel riquadro dove cadono; i metri restano quelli della linea', () => {
    const tiles = buildRoads({ roads: [{ c: 3, l: [[100, 10], [2900, 10]] }], rails: [], style: rs, heightAt: () => 1, urban: () => true, tile: 1000 });
    expect(tiles.map((t) => t.key)).toEqual(['0:0', '1:0', '2:0']);
    for (const t of tiles) {
      for (let i = 0; i < t.ribbons.positions.length; i += 3) {
        expect(t.ribbons.positions[i]!).toBeGreaterThanOrEqual(t.bounds[0]);
        expect(t.ribbons.positions[i]!).toBeLessThanOrEqual(t.bounds[2]);
      }
      for (const l of t.lamps) expect(Math.floor(l.x / 1000)).toBe(Number(t.key.split(':')[0]));
      expect(t.lamps.length).toBeGreaterThan(0);
      expect(t.sidewalks.indices.length).toBeGreaterThan(0);
    }
    // Il secondo riquadro comincia a metri già percorsi, non da zero.
    const along = tiles[1]!.ribbons.strip.filter((_, i) => i % 4 === 0);
    expect(Math.min(...along)).toBeGreaterThan(800);
  });
});

describe('mare di città', () => {
  const ws = style.mare as unknown as WaterfrontStyle;
  // Un quadrato di mare (antiorario): la terra sta fuori.
  const sea: Pt[] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];

  it('tratti di riva in città', () => {
    expect(urbanStretches(sea, (p) => p[1] === 0)).toEqual([
      [
        [0, 0],
        [100, 0],
      ],
    ]);
    expect(urbanStretches(sea, () => true)).toHaveLength(1);
  });

  it('banchina verso terra, muro verso il mare, palme sul lungomare', () => {
    const w = buildWaterfront({ rings: [sea], style: ws, heightAt: () => 3, urban: (p) => p[1] === 0, promenade: () => true });
    expect(upsideDown(w.quay.positions, null, w.quay.normals)).toBe(0);
    // Il piano della banchina sta fuori dal mare (y < 0) e alla quota della terra.
    const floor = w.quay.positions.filter((_, i) => i % 3 === 2).map((z) => -z);
    expect(Math.min(...floor)).toBeCloseTo(-ws.banchina.larga, 6);
    expect(Math.max(...floor)).toBeLessThanOrEqual(1e-9);
    expect(w.palms.length).toBe(Math.floor(100 / ws.palme.ogni) + 1);
    // Due muri: uno verso il mare (+y, cioè z negativo in three) e uno verso terra.
    const walls = new Set<number>();
    for (let i = 0; i < w.quay.kind.length / 2; i++) if (w.quay.kind[2 * i] === 0) walls.add(Math.sign(w.quay.normals[3 * i + 2]!));
    expect(walls).toEqual(new Set([1, -1]));
    for (const p of w.palms) expect(p.y).toBeLessThan(0);
  });
});

/** Il testo degli shader dopo le sostituzioni: niente segnaposto rimasti, niente numeri mancanti. */
function shaderText(m: THREE.Material): string {
  const sh = {
    vertexShader: '#include <common>\n#include <begin_vertex>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
  };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
  return sh.vertexShader + sh.fragmentShader;
}

describe('shader', () => {
  it('strade e banchine: gli shader non hanno segnaposto né numeri mancanti', () => {
    const tiles = buildRoads({ roads: [{ c: 3, l: [[10, 10], [300, 10]] }], rails: [{ l: [[10, 50], [300, 50]] }], style: rs, heightAt: () => 1, urban: () => true, tile: 1000 });
    const sea: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const water = buildWaterfront({ rings: [sea], style: style.mare as unknown as WaterfrontStyle, heightAt: () => 3, urban: () => true, promenade: () => true });
    const layer = createStreets(tiles, water, style as unknown as StreetColors, () => 1);
    const texts = new Set<string>();
    layer.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && m.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString()) texts.add(shaderText(m));
    });
    expect(texts.size).toBe(2);
    for (const t of texts) expect(t).not.toMatch(/\$\{|undefined|NaN/);
    layer.dispose();
  });
});
