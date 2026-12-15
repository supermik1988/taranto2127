/**
 * Le auto in three.js (C4d). Le parcheggiate sono istanze a riquadri, accese solo vicino alla
 * telecamera. Quelle in movimento sono un solo oggetto a istanze: a ogni immagine si rimettono al
 * loro posto solo le auto delle vie vicine, fino a un tetto.
 * Skill: `performance-optimization`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boundsDistance, type Bounds } from './buildings.js';
import { carOnLane, type CarStyle, type CarTile, type Lane } from './cars.js';

/** Scocca e abitacolo, lunga `long` sull'asse x, con la base sull'origine: 24 triangoli. */
export function carGeometry(long: number, wide: number): THREE.BufferGeometry {
  const tone = (g: THREE.BufferGeometry, v: number) => {
    const flat = g.toNonIndexed();
    g.dispose();
    flat.deleteAttribute('uv');
    flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes['position']!.count * 3).fill(v), 3));
    return flat;
  };
  const body = tone(new THREE.BoxGeometry(long, 0.75, wide).translate(0, 0.25 + 0.375, 0), 1);
  const cabin = tone(new THREE.BoxGeometry(long * 0.5, 0.55, wide * 0.9).translate(-long * 0.05, 1 + 0.275, 0), 0.42);
  const g = mergeGeometries([body, cabin])!;
  body.dispose();
  cabin.dispose();
  g.computeBoundingSphere();
  return g;
}

export interface CarRanges {
  /** Auto parcheggiate e in movimento fin qui dalla telecamera. */
  finoA: number;
  /** Tetto delle auto in movimento disegnate. */
  inMovimento: number;
}

export interface CarLayer {
  group: THREE.Group;
  update(x: number, y: number, height: number, time: number, ranges: CarRanges): void;
  /** Auto in movimento disegnate nell'ultima immagine. */
  moving(): number;
  dispose(): void;
}

export function createCars(
  parked: readonly CarTile[],
  lanes: readonly Lane[],
  s: CarStyle,
  maxMoving: number,
  /** Quota della strada in un punto, per una via di questa classe. */
  roadHeight: (x: number, y: number, roadClass: number) => number,
): CarLayer {
  const group = new THREE.Group();
  group.name = 'auto';
  const geometry = carGeometry(s.lunga, s.larga);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const palette = s.colori.map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const disposables: { dispose(): void }[] = [geometry, material];

  const parkedMeshes = parked.map((t) => {
    const n = t.cars.length / 4;
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    for (let i = 0; i < n; i++) {
      const [x, y, angle, color] = [t.cars[4 * i]!, t.cars[4 * i + 1]!, t.cars[4 * i + 2]!, t.cars[4 * i + 3]!];
      q.setFromAxisAngle(up, angle);
      mesh.setMatrixAt(i, m4.compose(pos.set(x, roadHeight(x, y, 4), -y), q, one));
      mesh.setColorAt(i, palette[color]!);
    }
    mesh.computeBoundingSphere();
    mesh.name = `auto-ferme-${t.key}`;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    disposables.push(mesh);
    return { mesh, bounds: t.bounds };
  });

  const traffic = new THREE.InstancedMesh(geometry, material, Math.max(1, maxMoving));
  traffic.name = 'auto-in-movimento';
  traffic.count = 0;
  traffic.frustumCulled = false; // le auto cambiano posto a ogni immagine
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(traffic);
  disposables.push(traffic);
  // Una volta sola: il colore di ogni posto si riscrive solo quando cambia l'auto che ci sta.
  const slotColor = new Int16Array(Math.max(1, maxMoving)).fill(-1);
  let moving = 0;

  return {
    group,
    update: (x, y, height, time, r) => {
      const near = (b: Bounds) => Math.hypot(boundsDistance(b, x, y), Math.max(0, height)) < r.finoA;
      for (const p of parkedMeshes) p.mesh.visible = near(p.bounds);
      let n = 0;
      const cap = Math.min(r.inMovimento, maxMoving);
      let colorsChanged = false;
      for (const lane of lanes) {
        if (n >= cap) break;
        if (!near(lane.bounds)) continue;
        for (let i = 0; i < lane.starts.length && n < cap; i++) {
          const c = carOnLane(lane, i, time);
          if (Math.hypot(c.x - x, c.y - y, height) > r.finoA) continue;
          q.setFromAxisAngle(up, c.angle);
          traffic.setMatrixAt(n, m4.compose(pos.set(c.x, roadHeight(c.x, c.y, lane.roadClass), -c.y), q, one));
          const color = lane.colors[i]!;
          if (slotColor[n] !== color) {
            slotColor[n] = color;
            traffic.setColorAt(n, palette[color]!);
            colorsChanged = true;
          }
          n++;
        }
      }
      traffic.count = n;
      moving = n;
      traffic.instanceMatrix.needsUpdate = true;
      if (colorsChanged && traffic.instanceColor) traffic.instanceColor.needsUpdate = true;
    },
    moving: () => moving,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
