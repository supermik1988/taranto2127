import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { boatGeometry, createHarbour } from './harbour-mesh.js';
import { buildHarbour, insideAny, mound, musselPoles, stations, type Flat, type HarbourStyle } from './harbour.js';
import type { Pt } from './sea.js';

const hs = style.porti as unknown as HarbourStyle;

describe('porti', () => {
  it('mette punti a passo fisso lungo una linea spezzata', () => {
    const st = stations([[0, 0], [10, 0], [10, 10]], 4);
    expect(st.map((s) => s.at)).toEqual([2, 6, 10, 14, 18]);
    expect(st[3]).toMatchObject({ x: 10, y: 4, ux: 0, uy: 1 });
  });

  it('il frangiflutti ha la cima sopra l’acqua e le facce girate verso fuori', () => {
    const out: Flat = { positions: [], normals: [] };
    mound(out, [[0, 0], [100, 0]], hs.frangiflutti.largo, hs.frangiflutti.alto, hs.frangiflutti.sotto);
    const ys = out.positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeCloseTo(hs.frangiflutti.alto);
    expect(Math.min(...ys)).toBeCloseTo(-hs.frangiflutti.sotto);
    // Ogni normale punta via dall'asse della diga (z = −y = 0) o in su.
    for (let i = 0; i < out.normals.length; i += 3) {
      const z = out.positions[i + 2]!;
      const nz = out.normals[i + 2]!;
      const ny = out.normals[i + 1]!;
      expect(ny).toBeGreaterThan(0);
      if (Math.abs(z) > hs.frangiflutti.largo / 4 + 1e-6) expect(Math.sign(nz)).toBe(Math.sign(z));
    }
  });

  it('le barche stanno in acqua, di traverso ai due lati del pontile, mai a terra', () => {
    // Riva sulla linea y = 0: mare a sud. Un pontile di 80 m verso sud.
    const shore = (_x: number, y: number) => -y;
    const h = buildHarbour({ pontili: [[[0, 5], [0, -80]]], pontiliAree: [], frangiflutti: [], frangifluttiAree: [] }, hs, shore);
    expect(h.boats.length).toBeGreaterThan(10);
    for (const b of h.boats) {
      expect(shore(b.x, b.y)).toBeGreaterThanOrEqual(hs.barche.daRiva);
      // Di traverso: la prua punta a est o a ovest, lontano dal pontile.
      expect(Math.abs(Math.sin(b.angle))).toBeLessThan(1e-6);
      expect(Math.sign(Math.cos(b.angle))).toBe(Math.sign(b.x));
      expect(Math.abs(b.x)).toBeCloseTo(hs.pontili.largo / 2 + b.length / 2 + 0.6, 5);
      expect(b.length).toBeGreaterThanOrEqual(hs.barche.lunghe[0]!);
      expect(b.length).toBeLessThanOrEqual(hs.barche.lunghe[1]!);
    }
    // I pali del pontile solo in acqua.
    for (const [, y] of h.piles) expect(y).toBeLessThan(0);
    expect(h.decks.positions.length).toBeGreaterThan(0);
  });

  it('i pali delle cozze stanno solo nel Mar Piccolo, lontani dalla riva, sempre gli stessi', () => {
    // Tutto mare tranne una striscia di terra a x < 3000.
    const shore = (x: number) => x - 3000;
    const tiles = musselPoles(hs.cozze, shore);
    const ring = hs.cozze.anello.map(([x, y]) => [x!, y!] as Pt);
    let n = 0;
    let wrong = 0;
    const half = hs.cozze.campo / 2;
    for (const t of tiles) {
      for (let i = 0; i < t.poles.length; i += 2) {
        const [x, y] = [t.poles[i]!, t.poles[i + 1]!];
        n++;
        // In acqua lontano dalla riva, nel suo riquadro, e nel campo il cui centro sta nell'anello.
        // Il campo del palo: i pali stanno dentro il campo, lontani dal suo bordo almeno un filare.
        const cx = (Math.floor(x / hs.cozze.campo) + 0.5) * hs.cozze.campo;
        const cy = (Math.floor(y / hs.cozze.campo) + 0.5) * hs.cozze.campo;
        const inner = half - hs.cozze.filariOgni + 1e-6;
        const ok =
          shore(x) >= hs.cozze.daRiva &&
          x >= t.bounds[0] && x < t.bounds[2] && y >= t.bounds[1] && y < t.bounds[3] &&
          Math.abs(x - cx) <= inner && Math.abs(y - cy) <= inner && insideAny([cx, cy], [ring]);
        if (!ok) wrong++;
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(wrong).toBe(0);
    const again = musselPoles(hs.cozze, shore);
    expect(again.map((t) => t.poles.length)).toEqual(tiles.map((t) => t.poles.length));
  });

  it('costruisce in three.js barche, pontili, scogliere e pali senza errori', () => {
    const { hull, deck } = boatGeometry(hs.barche.larghe);
    expect(hull.attributes['position']!.count).toBeGreaterThan(0);
    const box = hull.boundingBox ?? (hull.computeBoundingBox(), hull.boundingBox!);
    expect(box.max.x).toBeCloseTo(0.5);
    expect(box.min.x).toBeCloseTo(-0.5);
    hull.dispose();
    deck.dispose();
    const shore = (_x: number, y: number) => -y;
    const h = buildHarbour({ pontili: [[[0, 5], [0, -80]]], pontiliAree: [], frangiflutti: [[[100, -50], [300, -50]]], frangifluttiAree: [] }, hs, shore);
    const layer = createHarbour(h, musselPoles(hs.cozze, (x) => x - 3000).slice(0, 2), hs);
    expect(layer.group.children.map((c) => c.name)).toEqual(expect.arrayContaining(['pontili', 'pontili-pali', 'barche', 'barche-cabine', 'frangiflutti']));
    // Vicino ai pali li accende, lontano li spegne.
    const poles = layer.group.children.filter((c) => c.name.startsWith('cozze-'));
    expect(poles.length).toBeGreaterThan(0);
    const t0 = musselPoles(hs.cozze, (x) => x - 3000)[0]!;
    layer.update((t0.bounds[0] + t0.bounds[2]) / 2, (t0.bounds[1] + t0.bounds[3]) / 2, 100, 900);
    expect(poles.some((c) => c.visible)).toBe(true);
    layer.update(-50_000, 0, 100, 900);
    expect(poles.every((c) => !c.visible)).toBe(true);
    layer.dispose();
  });

  it('le aree dei frangiflutti sono piene, con gli scogli in pendio verso fuori', () => {
    const ring: Pt[] = [[0, 0], [100, 0], [100, 12], [0, 12]]; // antiorario, largo 12 m
    const h = buildHarbour({ pontili: [], pontiliAree: [], frangiflutti: [], frangifluttiAree: [ring] }, hs, () => 10);
    const pos = h.rocks.positions;
    // Il centro dell'area (50, 6) è coperto da un triangolo della cima.
    let covered = false;
    for (let i = 0; i < pos.length; i += 9) {
      const [ax, az, bx, bz, cx, cz] = [pos[i]!, pos[i + 2]!, pos[i + 3]!, pos[i + 5]!, pos[i + 6]!, pos[i + 8]!];
      if (Math.abs(pos[i + 1]! - hs.frangiflutti.alto) > 1e-6 || Math.abs(pos[i + 4]! - hs.frangiflutti.alto) > 1e-6) continue;
      const sign = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (px - rx) * (qz - rz) - (qx - rx) * (pz - rz);
      const [x, z] = [50, -6];
      const d1 = sign(x, z, ax, az, bx, bz);
      const d2 = sign(x, z, bx, bz, cx, cz);
      const d3 = sign(x, z, cx, cz, ax, az);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) covered = true;
    }
    expect(covered).toBe(true);
    // Le facce in pendio guardano via dall'area: il vertice sott'acqua sta fuori dal rettangolo.
    for (let i = 0; i < pos.length; i += 3) {
      if (pos[i + 1]! >= 0) continue;
      const [x, y] = [pos[i]!, -pos[i + 2]!];
      expect(x < 0 || x > 100 || y < 0 || y > 12).toBe(true);
    }
  });
});
