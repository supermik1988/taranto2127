import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { largestFreeArea } from '../free-area.js';
import { LOT_LOOKS, type LotLook } from '../looks.js';
import { insideRing, signedArea, type BuildingData } from './buildings.js';
import { cameraPosition, type View } from './camera.js';
import { TapTracker, flyView, frameView, groundHit, groundOffset, visibleLabels, type LabelBox } from './framing.js';
import { Kit, orientedBox } from './landmarks.js';
import { buildingsOfLots, drape, gridInside, lotShapes, placeAreas, placeAt, ringRibbon, type LotData, type LotStyle } from './lots.js';
import type { Pt } from './sea.js';
import { DISTANCE_MAX, DISTANCE_MIN } from './settings.js';

const geo = new URL('../../../content/geo/', import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = (name: string): any => JSON.parse(readFileSync(new URL(name, geo), 'utf8'));
const data = json('citta/lotti.json') as LotData;
const quarters = json('citta/aree.json').quartieri as Record<string, Pt[]>;
const buildings = json('citta/edifici.json').edifici as BuildingData[];
const style = json('stile-citta.json').lotti as LotStyle;
const start = JSON.parse(readFileSync(new URL('../data/partenza.json', geo), 'utf8')) as { plantLots: { id: string }[] };
const districts = Object.keys(JSON.parse(readFileSync(new URL('../data/quartieri.json', geo), 'utf8')).districts);
const places = placeAreas(data, quarters);
const FOV = (40 * Math.PI) / 180;

describe('contorni dei lotti', () => {
  it('la mappa conosce tutti i lotti e i quartieri del motore, e nessun altro', () => {
    expect(places.filter((p) => p.kind === 'lot').map((p) => p.id).sort()).toEqual(start.plantLots.map((l) => l.id).sort());
    expect(places.filter((p) => p.kind === 'district').map((p) => p.id).sort()).toEqual(districts.sort());
  });

  it('stanno dentro lo stabilimento, antiorari e senza sovrapporsi', () => {
    const lots = Object.entries(data.lotti);
    for (const [id, { contorno }] of lots) {
      expect(signedArea(contorno), id).toBeGreaterThan(50_000);
      // Il pontile segue la sponda: lì i vertici stanno sul bordo dello stabilimento.
      if (id !== 'lotto-banchine') for (const p of contorno) expect(data.stabilimento.some((r) => insideRing(p, r)), `${id} ${p}`).toBe(true);
      for (const [other, o] of lots) if (other !== id) for (const p of contorno) expect(insideRing(p, o.contorno), `${id} in ${other}`).toBe(false);
    }
  });

  it('ogni lotto ha i suoi edifici, e un edificio sta in un lotto solo', () => {
    const own = buildingsOfLots(buildings, places, new Set());
    const all = [...own.values()].flat().map((b) => b.id);
    expect(new Set(all).size).toBe(all.length);
    for (const [id, list] of own) expect(list.length, id).toBeGreaterThanOrEqual(id === 'lotto-banchine' ? 3 : 40);
    const first = own.get('lotto-cokerie')![0]!;
    expect(buildingsOfLots(buildings, places, new Set([first.id])).get('lotto-cokerie')).not.toContain(first);
  });

  it('il tocco preferisce il lotto allo stabilimento, e in mare non prende niente', () => {
    for (const p of places.filter((a) => a.kind === 'lot')) expect(placeAt(p.center, places)).toBe(p.id);
    expect(placeAt([-1000, 2250], places)).toBe('area-industriale');
    expect(placeAt([1900, 0], places)).toBe('tamburi');
    expect(placeAt([6091, 3148], places)).toBe('paolo-vi');
    expect(placeAt([0, -4000], places)).toBeNull();
  });
});

describe('forme dei lotti', () => {
  const slope = (x: number, y: number) => 10 + x * 0.01 + y * 0.02;
  const square: Pt[] = [[3, 3], [303, 3], [303, 203], [3, 203]];

  it('il telo copre esattamente il contorno e segue il terreno', () => {
    const kit = new Kit();
    drape(kit, square, slope, 1, '#ffffff');
    let area = 0;
    const p = kit.positions;
    for (let i = 0; i < p.length; i += 9) {
      area += Math.abs((p[i + 3]! - p[i]!) * (p[i + 8]! - p[i + 2]!) - (p[i + 6]! - p[i]!) * (p[i + 5]! - p[i + 2]!)) / 2;
      for (let k = 0; k < 9; k += 3) expect(p[i + k + 1]!).toBeCloseTo(slope(p[i + k]!, -p[i + k + 2]!) + 1, 6);
    }
    expect(area).toBeCloseTo(60_000, 3);
  });

  it('la linea del contorno è chiusa e larga uguale sui lati', () => {
    const r = ringRibbon(square, slope, 2);
    expect(Math.max(...r.indices)).toBe(r.positions.length / 3 - 1);
    expect([...r.indices.slice(-2)]).toEqual([1, 0]);
    // Su un angolo retto la bisettrice è lunga √2: i due lati restano larghi 1.
    expect(Math.hypot(r.sides[0]!, r.sides[1]!)).toBeCloseTo(Math.SQRT2, 6);
  });

  it('i capannoni in griglia stanno tutti nel contorno', () => {
    const { points, angle } = gridInside(square, [100, 60], 80, 40);
    expect(points).toHaveLength(9);
    expect(Math.abs(Math.sin(angle))).toBeLessThan(1e-9);
    expect(gridInside([[0, 0], [10, 0], [10, 10], [0, 10]], [100, 60], 80, 40).points).toEqual([[5, 5]]);
  });

  // Una prova per aspetto: tutte insieme arrivavano vicino al limite di tempo.
  const drawn = LOT_LOOKS.filter((l): l is Exclude<LotLook, 'fermo'> => l !== 'fermo');
  it.each(drawn)('l’aspetto «%s» disegna qualcosa in ogni lotto, sempre uguale, senza numeri rotti e senza pesare troppo', (look) => {
    for (const [id, { contorno }] of Object.entries(data.lotti)) {
      const kit = lotShapes(look, contorno, style, slope);
      const name = `${id} ${look}`;
      expect(kit.positions.length / 9, name).toBeGreaterThan(100);
      expect(kit.positions.length / 9, name).toBeLessThan(60_000);
      expect(kit.positions.every(Number.isFinite) && kit.normals.every(Number.isFinite), name).toBe(true);
      if (id === 'lotto-banchine') expect(lotShapes(look, contorno, style, slope).positions, name).toEqual(kit.positions);
    }
  });
});

describe('inquadrare un luogo', () => {
  const now: View = { x: 0, y: 0, distance: 1000, tilt: 0.8, azimuth: 0.7 };
  /** Dove si vede un punto del suolo piano, da −1 a 1. */
  const project = (v: View, [x, y]: Pt, aspect: number): Pt => {
    const [cx, cy, cz] = cameraPosition(v, 0);
    const back = [Math.sin(v.tilt) * Math.sin(v.azimuth), Math.cos(v.tilt), Math.sin(v.tilt) * Math.cos(v.azimuth)];
    const right = [Math.cos(v.azimuth), 0, -Math.sin(v.azimuth)];
    const up = [back[1]! * right[2]! - back[2]! * right[1]!, back[2]! * right[0]! - back[0]! * right[2]!, back[0]! * right[1]! - back[1]! * right[0]!];
    const d = [x - cx, -cy, -y - cz];
    const dot = (a: number[]) => a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!;
    const t = Math.tan(FOV / 2) * -dot(back);
    return [dot(right) / (t * aspect), dot(up) / t];
  };

  it('il punto del suolo visto in un angolo è quello giusto', () => {
    const o = groundOffset(now, 0.4, -0.6, FOV, 2)!;
    const [nx, ny] = project(now, o, 2);
    expect(nx).toBeCloseTo(0.4, 9);
    expect(ny).toBeCloseTo(-0.6, 9);
    expect(groundOffset({ ...now, tilt: 1.5 }, 0, 1, FOV, 2)).toBeNull();
  });

  it('ogni lotto finisce al centro della parte libera, tutto intero', () => {
    const free = { left: 450, top: 60, right: 1200, bottom: 700 };
    for (const p of places.filter((a) => a.kind === 'lot')) {
      const v = frameView(p, now, free, 1280, 720, FOV);
      const [cx, cy] = project(v, p.center, 1280 / 720);
      expect(((cx + 1) / 2) * 1280, p.id).toBeCloseTo(825, 3);
      expect(((1 - cy) / 2) * 720, p.id).toBeCloseTo(380, 3);
      expect(v.distance).toBeGreaterThanOrEqual(DISTANCE_MIN);
      expect(v.distance).toBeLessThanOrEqual(DISTANCE_MAX);
      expect(v.azimuth).toBe(now.azimuth);
    }
  });

  it('una parte libera minuscola si ignora, e un quartiere lontano ha la sua inquadratura', () => {
    const p = places[0]!;
    expect(frameView(p, now, { left: 0, top: 0, right: 20, bottom: 720 }, 1280, 720, FOV)).toEqual(frameView(p, now, null, 1280, 720, FOV));
    const far = places.find((a) => a.id === 'talsano-lama-san-vito')!;
    expect(frameView(far, now, null, 1280, 720, FOV)).toBe(far.view);
  });

  it('il volo parte e arriva giusto, e gira dal lato corto', () => {
    const to: View = { x: 10, y: 20, distance: 4000, tilt: 0.5, azimuth: 0.7 - 6 };
    expect(flyView(now, to, 0)).toEqual(now);
    const end = flyView(now, to, 1);
    expect(end.distance).toBeCloseTo(4000, 9);
    expect(end.azimuth).toBeCloseTo(0.7 - 6 + 2 * Math.PI, 9);
    expect(flyView(now, to, 0.5).distance).toBeCloseTo(2000, 6);
  });

  it('il raggio trova il suolo, anche su un rilievo, e in cielo niente', () => {
    const hill = (x: number) => (x > 500 && x < 520 ? 60 : 0);
    const s = Math.SQRT1_2;
    expect(groundHit([0, 0, 100], [s, 0, -s], () => 0)![0]).toBeCloseTo(100, 3);
    expect(groundHit([400, 0, 100], [s, 0, -s * 0.5], hill)![0]).toBeCloseTo(500, 0);
    expect(groundHit([0, 0, 100], [1, 0, 0.1], () => 0)).toBeNull();
  });
});

describe('tocco', () => {
  it('fermo e breve è un tocco; mosso, lungo, con due dita o col tasto destro no', () => {
    const t = new TapTracker();
    t.down(1, 100, 100, 0, true);
    t.move(1, 103, 101);
    expect(t.up(1, 103, 101, 200)).toBe(true);
    // Un dito che trema da fermo fa molta strada senza allontanarsi.
    t.down(1, 100, 100, 0, true);
    for (let k = 0; k < 20; k++) t.move(1, 100 + (k % 2) * 2, 100);
    expect(t.up(1, 100, 100, 300)).toBe(true);
    // Un giro che torna al punto di partenza è comunque trascinare.
    t.down(1, 100, 100, 0, true);
    t.move(1, 120, 100);
    t.move(1, 100, 100);
    expect(t.up(1, 100, 100, 200)).toBe(false);
    t.down(1, 100, 100, 0, true);
    expect(t.up(1, 100, 100, 900)).toBe(false);
    t.down(1, 100, 100, 0, true);
    t.down(2, 200, 100, 10, true);
    expect(t.up(2, 200, 100, 100)).toBe(false);
    expect(t.up(1, 100, 100, 120)).toBe(false);
    t.down(1, 100, 100, 0, false);
    expect(t.up(1, 100, 100, 50)).toBe(false);
  });

  it('dopo un gesto annullato il tocco torna a funzionare', () => {
    const t = new TapTracker();
    t.down(1, 0, 0, 0, true);
    t.cancel(1);
    expect(t.up(1, 0, 0, 10)).toBe(false);
    t.down(1, 0, 0, 20, true);
    expect(t.up(1, 0, 0, 30)).toBe(true);
  });
});

describe('etichette e parte libera', () => {
  const box = (x: number, y: number, depth: number, first = false): LabelBox => ({ x, y, width: 100, height: 40, depth, first });

  it('si vedono le più vicine senza sovrapporsi, e il luogo scelto vince', () => {
    expect(visibleLabels([box(200, 100, 900), box(240, 110, 500), box(500, 100, 2000)], 800, 400)).toEqual([false, true, true]);
    expect(visibleLabels([box(200, 100, 900, true), box(240, 110, 500)], 800, 400)).toEqual([true, false]);
    expect(visibleLabels([box(20, 100, 10), box(400, 395, 10), box(400, 200, Infinity)], 800, 400)).toEqual([false, false, false]);
  });

  it('sotto un comando un’etichetta non si vede, nemmeno a metà', () => {
    const pill = { left: 0, top: 0, right: 210, bottom: 50 };
    expect(visibleLabels([box(200, 60, 10, true), box(200, 75, 20), box(400, 30, 30)], 800, 400, [pill])).toEqual([false, true, true]);
  });

  it('una capsula in alto toglie una striscia, la scheda in basso il suo lato', () => {
    const r = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
    const canvas = r(0, 0, 640, 300);
    expect(largestFreeArea(canvas, [r(8, 8, 300, 42)])).toEqual({ left: 0, top: 42, right: 640, bottom: 300 });
    expect(largestFreeArea(canvas, [r(8, 180, 448, 292), r(8, 8, 300, 42), r(570, 8, 632, 150)])).toEqual({ left: 0, top: 42, right: 570, bottom: 180 });
    expect(largestFreeArea(canvas, [r(700, 0, 800, 50)])).toEqual({ left: 0, top: 0, right: 640, bottom: 300 });
  });

  it('il lato lungo di un lotto dà il verso ai capannoni', () => {
    expect(orientedBox(data.lotti['lotto-banchine']!.contorno).long).toBeGreaterThan(400);
  });
});
