import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import landmarkData from '../../../content/geo/citta/simboli.json';
import style from '../../../content/geo/stile-citta.json';
import { groupBuildings, type BuildingData } from './buildings.js';
import { createLandmarks } from './landmark-mesh.js';
import { Kit, buildLandmarks, orientedBox, rectangle, type LandmarkData, type LandmarkInput, type LandmarkStyle } from './landmarks.js';

const ls = style.simboli as unknown as LandmarkStyle;
const landmarks = landmarkData.simboli as LandmarkData[];
const buildings = (JSON.parse(readFileSync(new URL('../../../content/geo/citta/edifici.json', import.meta.url), 'utf8')) as { edifici: BuildingData[] }).edifici;
const GROUND = 5;
const LIFT = 0.2;
const input: LandmarkInput = {
  landmarks,
  buildings,
  style: ls,
  heightAt: () => GROUND,
  roadWidths: style.strade.larghezze,
  roadLift: () => LIFT,
};

/** Le quote (y di three.js) dei vertici dentro un rettangolo della mappa. */
function heightsIn(positions: number[], b: [number, number, number, number]): number[] {
  const out: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!;
    const y = -positions[i + 2]!;
    if (x >= b[0] - 1e-6 && x <= b[2] + 1e-6 && y >= b[1] - 1e-6 && y <= b[3] + 1e-6) out.push(positions[i + 1]!);
  }
  return out;
}

describe('luoghi simbolo', () => {
  it('trova il rettangolo più stretto di una sagoma ruotata', () => {
    const ring = rectangle(100, -50, 40, 10, 0.6);
    const box = orientedBox(ring);
    expect(box.cx).toBeCloseTo(100);
    expect(box.cy).toBeCloseTo(-50);
    expect(box.long).toBeCloseTo(40);
    expect(box.wide).toBeCloseTo(10);
    expect(Math.abs(Math.sin(box.angle - 0.6))).toBeLessThan(1e-6);
  });

  it('ogni triangolo ha la normale unitaria e perpendicolare alla sua faccia', () => {
    const k = new Kit();
    k.box(0, 0, 10, 4, 0.3, 0, 6, '#ffffff');
    k.cylinder(20, 0, 5, 0, 8, 12, '#ffffff');
    k.dome(40, 0, 5, 0, 4, 12, '#ffffff');
    expect(k.positions.length).toBeGreaterThan(0);
    for (let i = 0; i < k.positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = k.positions.slice(i, i + 9) as number[] as [number, number, number, number, number, number, number, number, number];
      const [nx, ny, nz] = k.normals.slice(i, i + 3) as [number, number, number];
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1);
      expect(Math.abs(nx * (bx - ax) + ny * (by - ay) + nz * (bz - az))).toBeLessThan(1e-6);
      expect(Math.abs(nx * (cx - ax) + ny * (cy - ay) + nz * (cz - az))).toBeLessThan(1e-6);
    }
  });

  it('costruisce tutti e sei i luoghi, sul posto, e toglie i quattro edifici veri dagli edifici normali', () => {
    const r = buildLandmarks(input);
    expect([...r.built.keys()].sort()).toEqual(['castello', 'concattedrale', 'duomo', 'governo', 'marinai', 'ponte_girevole']);
    expect([...r.replaced].sort()).toEqual(landmarks.flatMap((l) => (l.edificio === undefined ? [] : [l.edificio])).sort());
    for (const [key, b] of r.built) {
      // Il centro dichiarato da C4a sta dentro (o a ridosso) di ciò che si è costruito.
      expect(b.x, key).toBeGreaterThanOrEqual(b.bounds[0] - 5);
      expect(b.x, key).toBeLessThanOrEqual(b.bounds[2] + 5);
      expect(b.y, key).toBeGreaterThanOrEqual(b.bounds[1] - 5);
      expect(b.y, key).toBeLessThanOrEqual(b.bounds[3] + 5);
      // Niente di enorme: ogni luogo sta in poche centinaia di metri.
      expect(b.bounds[2] - b.bounds[0], key).toBeLessThan(250);
      expect(b.bounds[3] - b.bounds[1], key).toBeLessThan(250);
    }
    const groups = groupBuildings(buildings, 2000, r.replaced);
    const left = new Set(groups.flatMap((g) => g.items.map((b) => b.id)));
    for (const id of r.replaced) expect(left.has(id)).toBe(false);
  });

  it('le altezze sono quelle delle regole, e niente resta sospeso sopra il terreno', () => {
    const r = buildLandmarks(input);
    const p = r.buffers.positions;
    const ys = p.filter((_, i) => i % 3 === 1);
    // Tutto parte dal piede sotto il terreno (o sotto l'acqua, per il belvedere sul mare).
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(Math.min(0, GROUND) - ls.piede - 1e-6);
    const top = (key: string) => Math.max(...heightsIn(p, r.built.get(key)!.bounds));
    expect(top('castello')).toBeCloseTo(GROUND + ls.castello.torriAlte + ls.castello.merli.alto);
    expect(top('concattedrale')).toBeCloseTo(GROUND + ls.concattedrale.vela.alta);
    expect(top('duomo')).toBeCloseTo(GROUND + ls.duomo.campanile.alto + ls.duomo.campanile.punta);
    expect(top('governo')).toBeCloseTo(GROUND + ls.governo.corpo + ls.governo.torri.sopra);
    // I marinai: la base, poi le figure fino al disco più alto della sagoma.
    const sailorTop = Math.max(...ls.marinai.sagoma.flat().map(([, w]) => w));
    expect(top('marinai')).toBeCloseTo(GROUND + ls.marinai.base.alta + sailorTop);
    // Il ponte: la ringhiera sopra la strada, la travata sotto, mai più giù dell'altezza ai capi.
    const bridge = heightsIn(p, r.built.get('ponte_girevole')!.bounds);
    expect(Math.max(...bridge)).toBeCloseTo(GROUND + LIFT + Math.max(ls.ponte.ringhiera.alta, ls.ponte.torrette.sopra));
  });

  it('il ponte va da un capo all’altro, largo quanto la sua strada', () => {
    const r = buildLandmarks({ ...input, landmarks: landmarks.filter((l) => l.chiave === 'ponte_girevole') });
    const [[ax, ay], [bx, by]] = landmarks.find((l) => l.chiave === 'ponte_girevole')!.capi!;
    const b = r.built.get('ponte_girevole')!.bounds;
    expect(b[0]).toBeLessThanOrEqual(Math.min(ax, bx));
    expect(b[2]).toBeGreaterThanOrEqual(Math.max(ax, bx));
    expect(b[1]).toBeLessThanOrEqual(Math.min(ay, by));
    expect(b[3]).toBeGreaterThanOrEqual(Math.max(ay, by));
    // La travata è scura e più profonda ai capi che in mezzo.
    expect(ls.ponte.trave.capi).toBeGreaterThan(ls.ponte.trave.mezzo);
  });

  it('è ripetibile: due costruzioni danno gli stessi numeri', () => {
    const a = buildLandmarks(input).buffers;
    const b = buildLandmarks(input).buffers;
    expect(a.positions).toEqual(b.positions);
    expect(a.colors).toEqual(b.colors);
  });

  it('in three.js è un oggetto solo, con le ombre e pochi triangoli', () => {
    const r = buildLandmarks(input);
    const layer = createLandmarks(r.buffers);
    expect(layer.group.children).toHaveLength(1);
    const mesh = layer.group.children[0] as unknown as { castShadow: boolean; geometry: { attributes: Record<string, { count: number }> } };
    expect(mesh.castShadow).toBe(true);
    expect(mesh.geometry.attributes['position']!.count).toBe(r.buffers.positions.length / 3);
    expect(layer.triangles).toBeLessThan(30_000);
    layer.dispose();
  });
});
