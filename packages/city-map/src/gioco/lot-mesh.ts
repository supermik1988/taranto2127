/**
 * I lotti dello stabilimento in three.js (T2a): gli edifici di oggi, arrugginiti, finché il lotto è
 * fermo; poi le forme di `lots.ts`. Contorni sottili su tutti i lotti, più forti su quello scelto.
 */
import * as THREE from 'three';
import type { LotLook } from '../looks.js';
import { buildingMaterial, tileGeometry, type FacadeStyle } from './building-mesh.js';
import { lineMaterial } from './border-mesh.js';
import { boundsDistance, groupBuildings, type BuildingData, type Bounds, type TileBuilder, type TileGroup } from './buildings.js';
import { borderWidth } from './border.js';
import { filledMaterial } from './landmark-mesh.js';
import { Kit } from './landmarks.js';
import { DRAPE_LIFT, drape, lotShapes, ringRibbon, type LotStyle, type PlaceArea } from './lots.js';
import type { Pt } from './sea.js';

export interface LotLayer {
  group: THREE.Group;
  /** Cambia l'aspetto dei lotti indicati; vero se qualcosa è cambiato. */
  setLooks(looks: Readonly<Record<string, LotLook>>): boolean;
  look(id: string): LotLook | undefined;
  /** Mette in evidenza un luogo, o nessuno. */
  select(id: string | null): void;
  /** Il lotto le cui forme sono colpite per prime dal raggio, o null. */
  hit(ray: THREE.Raycaster): { id: string; distance: number } | null;
  /** x est e y nord del punto guardato, distanza della telecamera, raggio in cui si vedono e in cui fanno ombra. */
  update(x: number, y: number, distance: number, range: number, shadows: number): void;
  /** Cambia quando cambia ciò che fa ombra. */
  version(): number;
  dispose(): void;
}

/** Larghezza della linea rispetto al confine della zona giocabile, e quota sul suolo. */
const LINE = { every: 0.55, selected: 1.5, lift: 1.6, selectedLift: 2.4, veilLift: DRAPE_LIFT + 0.6 } as const;

function geometryOf(kit: Kit): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(kit.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(kit.normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(kit.colors, 3));
  g.computeBoundingSphere();
  return g;
}

export function createLots(
  places: readonly PlaceArea[],
  buildings: ReadonlyMap<string, readonly BuildingData[]>,
  builder: (g: TileGroup) => TileBuilder,
  style: { lotti: LotStyle } & FacadeStyle,
  heightAt: (x: number, y: number) => number,
): LotLayer {
  const s = style.lotti;
  const group = new THREE.Group();
  group.name = 'lotti';
  const rust = buildingMaterial(style);
  rust.color.set(s.fermo.tinta);
  const shapes = filledMaterial('gioco-lotti');
  const lines = lineMaterial(s.contorno, 0.75);
  const chosen = lineMaterial(s.scelto, 1);
  const veil = new THREE.MeshBasicMaterial({ color: s.scelto, transparent: true, opacity: s.velo, depthWrite: false });
  const still = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true);
    o.matrixWorldAutoUpdate = false;
  };

  const ribbon = (rings: readonly (readonly Pt[])[], lift: number, material: THREE.Material): THREE.Mesh[] =>
    rings.map((ring) => {
      const b = ringRibbon(ring, heightAt, lift);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
      g.setAttribute('side', new THREE.BufferAttribute(b.sides, 3));
      g.setIndex(new THREE.BufferAttribute(b.indices, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material);
      mesh.renderOrder = 5;
      return mesh;
    });

  const lots = places
    .filter((p) => p.kind === 'lot')
    .map((place) => {
      const holder = new THREE.Group();
      const ring = place.rings[0]!;
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      const bounds: Bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      // Tutti gli edifici del lotto in un oggetto solo: un riquadro grande quanto la mappa.
      const old = groupBuildings(buildings.get(place.id) ?? [], Infinity).map((g) => {
        const work = builder(g);
        work.step(Infinity, () => 0);
        const mesh = new THREE.Mesh(tileGeometry(work.result().buffers), rust);
        mesh.renderOrder = -0.5;
        mesh.receiveShadow = true;
        return mesh;
      });
      holder.add(...old, ...ribbon([ring], LINE.lift, lines));
      group.add(holder);
      return { place, holder, ring, bounds, old, look: 'fermo' as LotLook, shape: null as THREE.Mesh | null };
    });
  still(group);

  let highlight: THREE.Group | null = null;
  let selected: string | null = null;
  let version = 0;
  const clearHighlight = () => {
    if (highlight === null) return;
    group.remove(highlight);
    for (const o of highlight.children) (o as THREE.Mesh).geometry.dispose();
    highlight = null;
  };

  return {
    group,
    setLooks: (looks) => {
      let changed = false;
      for (const lot of lots) {
        const look = looks[lot.place.id];
        if (look === undefined || look === lot.look) continue;
        lot.look = look;
        changed = true;
        if (lot.shape !== null) {
          lot.holder.remove(lot.shape);
          lot.shape.geometry.dispose();
          lot.shape = null;
        }
        for (const m of lot.old) m.visible = look === 'fermo';
        if (look !== 'fermo') {
          lot.shape = new THREE.Mesh(geometryOf(lotShapes(look, lot.ring, s, heightAt)), shapes);
          lot.shape.receiveShadow = true;
          lot.holder.add(lot.shape);
          still(lot.shape);
        }
      }
      if (changed) version += 1;
      return changed;
    },
    look: (id) => lots.find((l) => l.place.id === id)?.look,
    select: (id) => {
      if (id === selected) return;
      selected = id;
      clearHighlight();
      const place = places.find((p) => p.id === id);
      if (place === undefined || place.rings.length === 0) return;
      highlight = new THREE.Group();
      highlight.add(...ribbon(place.rings, LINE.selectedLift, chosen));
      // Il velo solo sui lotti: su un quartiere intero coprirebbe le case.
      if (place.kind === 'lot') {
        const kit = new Kit();
        drape(kit, place.rings[0]!, heightAt, LINE.veilLift, s.scelto);
        const mesh = new THREE.Mesh(geometryOf(kit), veil);
        mesh.renderOrder = 4;
        highlight.add(mesh);
      }
      group.add(highlight);
      still(highlight);
    },
    hit: (ray) => {
      let best: { id: string; distance: number } | null = null;
      for (const lot of lots) {
        if (!lot.holder.visible) continue;
        const targets = lot.shape !== null ? [lot.shape] : lot.old;
        const h = ray.intersectObjects(targets, false)[0];
        if (h !== undefined && (best === null || h.distance < best.distance)) best = { id: lot.place.id, distance: h.distance };
      }
      return best;
    },
    update: (x, y, distance, range, shadows) => {
      lines.uniforms['uWidth']!.value = borderWidth(distance) * LINE.every;
      chosen.uniforms['uWidth']!.value = borderWidth(distance) * LINE.selected;
      for (const lot of lots) {
        const d = boundsDistance(lot.bounds, x, y);
        lot.holder.visible = d < range;
        for (const m of lot.old) m.castShadow = d < shadows;
        if (lot.shape !== null) lot.shape.castShadow = d < shadows;
      }
    },
    version: () => version,
    dispose: () => {
      clearHighlight();
      for (const lot of lots) for (const o of lot.holder.children) (o as THREE.Mesh).geometry.dispose();
      for (const m of [rust, shapes, lines, chosen, veil]) m.dispose();
    },
  };
}
