import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { createCars } from './car-mesh.js';
import { carOnLane, parkedCars, pointAt, trafficLanes, type CarStyle } from './cars.js';
import type { RoadData, RoadStyle } from './roads.js';
import type { Pt } from './sea.js';

const cs = style.auto as unknown as CarStyle;
const rs = style.strade as unknown as RoadStyle;

describe('auto', () => {
  it('trova il punto a una distanza lungo la linea', () => {
    const line: Pt[] = [[0, 0], [10, 0], [10, 20]];
    const at = new Float64Array([0, 10, 30]);
    expect(pointAt(line, at, 5)).toMatchObject({ x: 5, y: 0, ux: 1, uy: 0 });
    expect(pointAt(line, at, 20)).toMatchObject({ x: 10, y: 10, ux: 0, uy: 1 });
  });

  it('le parcheggiate stanno al bordo della via, nel suo verso, lontane dagli incroci, solo in città', () => {
    const roads: RoadData[] = [{ c: 3, l: [[0, 0], [300, 0]] }, { c: 1, l: [[0, 100], [300, 100]] }];
    const tiles = parkedCars(roads, cs, rs, () => true);
    const cars = tiles.flatMap((t) => Array.from({ length: t.cars.length / 4 }, (_, i) => Array.from(t.cars.slice(4 * i, 4 * i + 4))));
    expect(cars.length).toBeGreaterThan(20);
    const edge = rs.larghezze[3]! / 2 - cs.larga / 2 - 0.2;
    for (const [x, y, angle, color] of cars) {
      expect(Math.abs(Math.abs(y!) - edge)).toBeLessThan(1e-4); // solo la via di quartiere, al bordo
      expect(x).toBeGreaterThanOrEqual(cs.parcheggi.margine - 1e-6);
      expect(x).toBeLessThanOrEqual(300 - cs.parcheggi.margine + 1e-6);
      expect(Math.abs(Math.sin(angle!))).toBeLessThan(1e-6);
      expect(color).toBeLessThan(cs.colori.length);
    }
    // Su entrambi i lati, con una parte dei posti vuota.
    expect(cars.some(([, y]) => y! > 0) && cars.some(([, y]) => y! < 0)).toBe(true);
    const places = 2 * Math.floor((300 - 2 * cs.parcheggi.margine) / cs.parcheggi.posto + 1);
    expect(cars.length).toBeLessThan(places);
    expect(parkedCars(roads, cs, rs, () => false)).toEqual([]);
  });

  it('nel traffico ogni via ha due corsie, a destra del verso di marcia, e le auto avanzano col tempo', () => {
    const lanes = trafficLanes([{ c: 2, l: [[0, 0], [1000, 0]] }], cs, rs);
    expect(lanes.length).toBe(2);
    const forward = lanes[0]!;
    const a = carOnLane(forward, 0, 0);
    const b = carOnLane(forward, 0, 1);
    expect(a.y).toBeCloseTo(-forward.offset); // verso est: la destra è a sud
    expect(b.x - a.x).toBeCloseTo(forward.speed);
    expect(carOnLane(lanes[1]!, 0, 0).y).toBeCloseTo(forward.offset); // verso ovest: a nord
    // In fondo alla via si ricomincia: la posizione resta sulla via.
    const late = carOnLane(forward, 0, 1e5);
    expect(late.x).toBeGreaterThanOrEqual(0);
    expect(late.x).toBeLessThanOrEqual(1000);
    expect(forward.starts.length).toBe(Math.floor(1000 / cs.traffico.ogni));
  });

  it('in three.js mette in movimento solo le auto vicine, fino al tetto', () => {
    const roads: RoadData[] = [{ c: 2, l: [[0, 0], [1000, 0]] }, { c: 2, l: [[20_000, 0], [21_000, 0]] }];
    const layer = createCars(parkedCars(roads, cs, rs, () => true), trafficLanes(roads, cs, rs), cs, 5, () => 0);
    layer.update(500, 0, 100, 0, { finoA: 2000, inMovimento: 100 });
    expect(layer.moving()).toBe(5);
    layer.update(500, 0, 100, 0, { finoA: 2000, inMovimento: 3 });
    expect(layer.moving()).toBe(3);
    layer.update(10_000, 0, 100, 0, { finoA: 2000, inMovimento: 100 });
    expect(layer.moving()).toBe(0);
    layer.dispose();
  });
});
