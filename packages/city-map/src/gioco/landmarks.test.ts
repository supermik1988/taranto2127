import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import landmarkData from '../../../content/geo/citta/simboli.json';
import style from '../../../content/geo/stile-citta.json';
import { groupBuildings, insideRing, signedArea, type BuildingData } from './buildings.js';
import { createLandmarks } from './landmark-mesh.js';
import { Kit, bridgeDeck, buildLandmarks, cathedralLayout, orientedBox, rectangle, type LandmarkData, type LandmarkInput, type LandmarkStyle } from './landmarks.js';
import { addRibbon, type RibbonBuffers } from './roads.js';
import type { Pt } from './sea.js';
import { buildWaterfront, type WaterfrontStyle } from './waterfront.js';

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
  quay: style.mare.banchina,
  sea: [],
};
const byKey = (k: string) => landmarks.find((l) => l.chiave === k)!;
const sagoma = (k: string) => buildings.find((b) => b.id === byKey(k).edificio)!.a;

/** Distanza di un punto da un anello (zero dentro). */
function outside(p: Pt, ring: readonly Pt[]): number {
  if (insideRing(p, ring)) return 0;
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j]!;
    const [bx, by] = ring[i]!;
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / l2));
    best = Math.min(best, Math.hypot(p[0] - ax - t * (bx - ax), p[1] - ay - t * (by - ay)));
  }
  return best;
}

/** I vertici (x, y della mappa e quota) di un luogo solo. */
function vertices(key: string, over: Partial<LandmarkInput> = {}): [number, number, number][] {
  const r = buildLandmarks({ ...input, ...over, landmarks: [byKey(key)] });
  const p = r.buffers.positions;
  const out: [number, number, number][] = [];
  for (let i = 0; i < p.length; i += 3) out.push([p[i]!, -p[i + 2]!, p[i + 1]!]);
  return out;
}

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
      // La normale va dal verso dell'ordine dei vertici (regola della mano destra): il materiale a
      // due facce la gira da solo sulle facce viste da dietro.
      const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
      const [vx, vy, vz] = [cx - ax, cy - ay, cz - az];
      expect(nx * (uy * vz - uz * vy) + ny * (uz * vx - ux * vz) + nz * (ux * vy - uy * vx)).toBeGreaterThan(0);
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

  it('il ponte combacia con la strada su ponte di `roads.ts`, anche sul terreno in pendenza', () => {
    const slope = (x: number, y: number) => 3 + 0.04 * (x - 2400) + 0.03 * (y + 2400);
    const over = { heightAt: slope };
    const l = byKey('ponte_girevole');
    const [[ax, ay], [bx, by]] = l.capi!;
    const width = style.strade.larghezze[ls.ponte.classe]!;
    const ribbon: RibbonBuffers = { positions: [], strip: [], kind: [], indices: [] };
    // Una linea con molti punti: la quota si confronta anche in mezzo al ponte, non solo ai capi.
    const line: Pt[] = Array.from({ length: 21 }, (_, i) => [ax + ((bx - ax) * i) / 20, ay + ((by - ay) * i) / 20]);
    addRibbon(ribbon, line, slope, { from: -width / 2, to: width / 2, lift: LIFT, kind: 0, roadClass: ls.ponte.classe, junctionStart: false, junctionEnd: false, bridge: true });
    const deck = bridgeDeck(l, { ...input, ...over });
    const len = Math.hypot(bx - ax, by - ay);
    const [nx, ny] = [-(by - ay) / len, (bx - ax) / len];
    expect(ribbon.positions.length).toBe(21 * 2 * 3);
    for (let i = 0; i < ribbon.positions.length; i += 3) {
      const [x, h, y] = [ribbon.positions[i]!, ribbon.positions[i + 1]!, -ribbon.positions[i + 2]!];
      const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len ** 2;
      const side = Math.sign((x - ax) * nx + (y - ay) * ny);
      expect(deck(t, side)).toBeCloseTo(h, 6);
    }
    // Il filo alto delle travi sta sull'asfalto: in ogni punto del ponte, la quota della strada è un
    // vertice del ponte costruito, ai due bordi.
    const vs = vertices('ponte_girevole', over);
    const half = width / 2 + ls.ponte.trave.scosta;
    const n = ls.ponte.trave.segmenti;
    for (const t of [Math.round(n / 4) / n, Math.round(n / 2) / n, Math.round((3 * n) / 4) / n]) {
      for (const side of [-1, 1]) {
        const [x, y] = [ax + (bx - ax) * t + nx * half * side, ay + (by - ay) * t + ny * half * side];
        const match = vs.some(([vx, vy, vz]) => Math.hypot(vx - x, vy - y) < 1e-6 && Math.abs(vz - deck(t, side)) < 1e-6);
        expect(match, `t ${t}, lato ${side}`).toBe(true);
      }
    }
  });

  it('il belvedere del Palazzo del Governo sporge verso il mare e sta appena sopra la banchina che copre', () => {
    // Terreno che scende verso sud-ovest, come davanti al palazzo.
    const slope = (x: number, y: number) => Math.max(0, 10 + 0.08 * (x - 2700) + 0.08 * (y + 2700));
    const ring = sagoma('governo')[0]!;
    const [fa, fb] = ls.governo.fronte;
    const [mx, my] = [(fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2];
    const [cx, cy] = ring.reduce(([sx, sy], [x, y]) => [sx + x / ring.length, sy + y / ring.length], [0, 0]);
    const len = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
    let [ox, oy] = [(fb[1] - fa[1]) / len, -(fb[0] - fa[0]) / len];
    if ((mx - cx) * ox + (my - cy) * oy < 0) [ox, oy] = [-ox, -oy];
    const bv = ls.governo.belvedere;
    const [bcx, bcy] = [mx + ox * bv.davanti, my + oy * bv.davanti];
    const [tx, ty] = [-oy, ox];
    // Una riva curva sotto il lato dritto: al centro sul diametro, ai capi 5 m verso terra.
    const shoreLine: Pt[] = [];
    for (let a = -80; a <= 80; a += 10) {
      const back = 5 * Math.min(1, (a / bv.raggio) ** 2);
      shoreLine.push([bcx + tx * a - ox * back, bcy + ty * a - oy * back]);
    }
    let seaRing: Pt[] = [...shoreLine, [bcx + tx * 80 + ox * 300, bcy + ty * 80 + oy * 300], [bcx - tx * 80 + ox * 300, bcy - ty * 80 + oy * 300]];
    if (signedArea(seaRing) < 0) seaRing = [...seaRing].reverse();
    const vs = vertices('governo', { heightAt: slope, sea: [seaRing] });
    // Il punto più basso (il belvedere che scende in acqua) sta fuori dalla sagoma, dal lato del fronte.
    const low = vs.reduce((a, b) => (b[2] < a[2] ? b : a));
    expect(outside([low[0], low[1]], ring)).toBeGreaterThan(bv.davanti - bv.raggio - 1);
    expect((low[0] - mx) * (mx - cx) + (low[1] - my) * (my - cy)).toBeGreaterThan(0);
    // La quota del piano: quella che `waterfront.ts` dà alla banchina coperta dalla piazza, più il poco
    // che la supera. Né sotto (la banchina spunterebbe) né sopra di un metro (resterebbe un gradino).
    const flat = vs.filter(([x, y]) => outside([x, y], ring) > 20).map(([, , z]) => z);
    const deck = Math.max(...flat) - bv.parapetto;
    const quay = buildWaterfront({ rings: [seaRing], style: style.mare as unknown as WaterfrontStyle, heightAt: slope, urban: () => true, promenade: () => false }).quay.positions;
    let covered = -Infinity;
    for (let i = 0; i < quay.length; i += 3) {
      const [x, y] = [quay[i]!, -quay[i + 2]!];
      const along = (x - bcx) * tx + (y - bcy) * ty;
      const back = -((x - bcx) * ox + (y - bcy) * oy);
      // Solo il bordo verso il mare della banchina (sulla riva), sotto il lato dritto della piazza.
      if (Math.abs(along) <= bv.raggio + bv.margine && back >= -bv.margine && back <= bv.rientro + bv.margine && shoreLine.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 1e-6)) covered = Math.max(covered, quay[i + 1]!);
    }
    expect(Number.isFinite(covered)).toBe(true);
    expect(deck).toBeCloseTo(covered + bv.sopraBanchina, 6);
    // Il piano copre la fascia di riva fino al rientro: nessun cuneo d'acqua ai due capi.
    const inland = vs.filter(([x, y]) => (x - bcx) * ox + (y - bcy) * oy < -bv.rientro + 0.01);
    expect(inland.length).toBeGreaterThan(0);
  });

  it('la facciata del Duomo sta sulla sagoma, il campanile è appoggiato al fianco dal lato dei dati', () => {
    const ring = sagoma('duomo')[0]!;
    const lay = cathedralLayout(ring, ls.duomo);
    // Più stretta del rettangolo che conta i bracci, con il centro e gli spigoli sulla sagoma.
    expect(lay.front.width).toBeLessThan(orientedBox(ring).wide - 1);
    expect(outside([lay.front.x, lay.front.y], ring)).toBeLessThan(0.5);
    const [rx, ry] = lay.right;
    // «Destra» è davvero la destra di chi guarda la facciata: il verso dentro il corpo girato di −90°.
    expect(rx).toBeCloseTo(lay.inward[1], 9);
    expect(ry).toBeCloseTo(-lay.inward[0], 9);
    for (const side of [-1, 1]) {
      const corner: Pt = [lay.front.x + (rx * side * lay.front.width) / 2, lay.front.y + (ry * side * lay.front.width) / 2];
      // La facciata segue il tratto vero del fronte: gli spigoli stanno sulla sagoma (erano fuori di 16 m).
      expect(outside(corner, ring)).toBeLessThan(0.5);
    }
    // Il fronte è l'estremità vicina al punto «facciata», non quella opposta.
    const [ux, uy] = lay.inward;
    expect(Math.abs((ls.duomo.facciata[0] - lay.front.x) * ux + (ls.duomo.facciata[1] - lay.front.y) * uy)).toBeLessThan(orientedBox(ring).long / 4);
    // Campanile: a destra di chi guarda la facciata, toccando il muro (né staccato né dentro).
    const want = ls.duomo.campanile.verso === 'destra' ? 1 : -1;
    expect(Math.sign((lay.tower.x - lay.front.x) * rx + (lay.tower.y - lay.front.y) * ry)).toBe(want);
    // Il lato della torre verso la chiesa sta sul muro: i suoi due spigoli toccano la sagoma.
    const cp = ls.duomo.campanile;
    const square = rectangle(lay.tower.x, lay.tower.y, cp.lato, cp.lato, lay.tower.angle);
    const near = square.map((c) => outside(c, ring)).sort((a, b) => a - b);
    expect(near[0]).toBeLessThan(0.05);
    expect(near[1]).toBeLessThan(0.05);
    expect(near[3]).toBeGreaterThan(cp.lato - cp.appoggio - 0.5);
    // Con i vertici in ordine inverso non cambia niente.
    const back = cathedralLayout([...ring].reverse(), ls.duomo);
    expect(back.tower.x).toBeCloseTo(lay.tower.x, 6);
    expect(back.tower.y).toBeCloseTo(lay.tower.y, 6);
  });

  it('ogni torre del castello ha la sua merlatura', () => {
    const vs = vertices('castello');
    const top = GROUND + ls.castello.torriAlte + ls.castello.merli.alto;
    for (const t of ls.castello.torri) {
      const teeth = vs.filter(([x, y, z]) => Math.abs(z - top) < 1e-6 && Math.hypot(x - t.x, y - t.y) < t.r + 1);
      // Ogni merlo ha 4 vertici in cima (due triangoli del coperchio: 6 vertici).
      expect(teeth.length / 6, `torre in ${t.x}, ${t.y}`).toBeGreaterThanOrEqual(Math.floor((2 * Math.PI * (t.r - 1)) / ls.castello.merli.ogni));
    }
  });

  it('la vela della Concattedrale non resta sospesa fuori dal tetto', () => {
    const ring = sagoma('concattedrale')[0]!;
    const roof = GROUND + ls.concattedrale.corpo - ls.concattedrale.vela.dentro;
    // I montanti che partono dal tetto hanno il piede sulla sagoma; gli altri scendono a terra.
    const v = ls.concattedrale.vela;
    const vs = vertices('concattedrale');
    const onRoof = vs.filter(([, , z]) => Math.abs(z - roof) < 1e-6);
    expect(onRoof.length).toBeGreaterThan(0);
    for (const [x, y] of onRoof) expect(outside([x, y], ring)).toBeLessThan(Math.hypot(v.barra, v.spessa) / 2 + 0.05);
  });

  it('le due figure dei marinai non stanno sullo stesso piano', () => {
    const vs = vertices('marinai');
    const f = (ls.marinai.verso * Math.PI) / 180;
    const base = GROUND + ls.marinai.base.alta;
    const along = vs.filter(([, , z]) => z > base + 1e-6).map(([x, y]) => (x - byKey('marinai').x) * Math.cos(f) + (y - byKey('marinai').y) * Math.sin(f));
    const planes = [...new Set(along.map((a) => a.toFixed(3)))].map(Number).sort((a, b) => a - b);
    // Quattro piani distinti (davanti e dietro di ciascuna figura), separati almeno di un poco.
    expect(planes).toHaveLength(4);
    for (let i = 1; i < planes.length; i++) expect(planes[i]! - planes[i - 1]!).toBeGreaterThan(0.01);
  });

  it('è ripetibile: due costruzioni danno gli stessi numeri', () => {
    const a = buildLandmarks(input).buffers;
    const b = buildLandmarks(input).buffers;
    expect(a.positions).toEqual(b.positions);
    expect(a.colors).toEqual(b.colors);
  });

  it('in three.js è un oggetto solo, con le ombre da vicino e pochi triangoli', () => {
    const r = buildLandmarks(input);
    const layer = createLandmarks(r.buffers);
    expect(layer.group.children).toHaveLength(1);
    const mesh = layer.group.children[0] as unknown as { castShadow: boolean; geometry: { attributes: Record<string, { count: number }> } };
    // L'ombra si accende solo da vicino, come per gli edifici.
    expect(mesh.castShadow).toBe(false);
    layer.update(true);
    expect(mesh.castShadow).toBe(true);
    layer.update(false);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.geometry.attributes['position']!.count).toBe(r.buffers.positions.length / 3);
    expect(layer.triangles).toBeLessThan(8_000);
    layer.dispose();
  });
});
