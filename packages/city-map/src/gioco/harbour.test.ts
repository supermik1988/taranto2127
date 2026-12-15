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
    const shore = (x: number, _y = 0) => x - 3000;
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
        const cx = (Math.floor(x / hs.cozze.campo) + 0.5) * hs.cozze.campo;
        const cy = (Math.floor(y / hs.cozze.campo) + 0.5) * hs.cozze.campo;
        const ok =
          shore(x) >= hs.cozze.daRiva &&
          x >= t.bounds[0] && x < t.bounds[2] && y >= t.bounds[1] && y < t.bounds[3] &&
          Math.abs(x - cx) <= half && Math.abs(y - cy) <= half && insideAny([cx, cy], [ring]);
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
    layer.update(0, 0, 100, 900);
    layer.dispose();
  });
});
