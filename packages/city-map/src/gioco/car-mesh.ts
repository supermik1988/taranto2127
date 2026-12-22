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
import { shownShare, shuffledOrder } from './tree-mesh.js';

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
  /** Fin qui tutte le parcheggiate; oltre se ne disegna una quota che scende fino a `lontane`. */
  piene: number;
  lontane: number;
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
    const n = t.cars.length / 5;
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    // Ordine mescolato fisso: da lontano se ne disegna solo la prima parte, sparsa su tutto il riquadro.
    const order = shuffledOrder(n, `auto:${t.key}`);
    for (let i = 0; i < n; i++) {
      const o = order[i]! * 5;
      const [x, y, angle, color, roadClass] = [t.cars[o]!, t.cars[o + 1]!, t.cars[o + 2]!, t.cars[o + 3]!, t.cars[o + 4]!];
      q.setFromAxisAngle(up, angle);
      mesh.setMatrixAt(i, m4.compose(pos.set(x, roadHeight(x, y, roadClass), -y), q, one));
      mesh.setColorAt(i, palette[color]!);
    }
    mesh.computeBoundingSphere();
    mesh.name = `auto-ferme-${t.key}`;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    disposables.push(mesh);
    return { mesh, bounds: t.bounds, n };
  });

  const traffic = new THREE.InstancedMesh(geometry, material, Math.max(1, maxMoving));
  traffic.name = 'auto-in-movimento';
  traffic.count = 0;
  traffic.frustumCulled = false; // le auto cambiano posto a ogni immagine
  // Posizioni e colori cambiano mentre la telecamera si muove: buffer dinamici. Un buffer statico
  // aggiornato spesso fa aspettare la scheda grafica (scatti misurati trascinando la mappa).
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  traffic.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, maxMoving) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  group.add(traffic);
  disposables.push(traffic);
  // Una volta sola: il colore di ogni posto si riscrive solo quando cambia l'auto che ci sta.
  const slotColor = new Int16Array(Math.max(1, maxMoving)).fill(-1);
  let moving = 0;
  // Vie vicine alla telecamera, ricalcolate ogni `RECOUNT` metri di spostamento.
  const RECOUNT = 40;
  const near: number[] = [];
  const laneDist = new Float64Array(lanes.length);
  let [lastX, lastY, lastH, lastRange] = [Infinity, Infinity, Infinity, -1];
  const spot = { x: 0, y: 0, angle: 0 };

  return {
    group,
    update: (x, y, height, time, r) => {
      const dist = (b: Bounds) => Math.hypot(boundsDistance(b, x, y), Math.max(0, height));
      const share = { pieni: r.piene, finoA: r.finoA, ombre: 0 };
      for (const p of parkedMeshes) {
        p.mesh.count = Math.ceil(p.n * shownShare(dist(p.bounds), share, r.lontane));
        p.mesh.visible = p.mesh.count > 0;
      }
      // Le vie vicine, dalla più vicina: se si arriva al tetto, restano le auto più vicine. L'elenco
      // si rifà solo quando la telecamera si è spostata di un tratto: a ogni immagine niente oggetti nuovi.
      if (Math.hypot(x - lastX, y - lastY, height - lastH) > RECOUNT || r.finoA !== lastRange) {
        [lastX, lastY, lastH, lastRange] = [x, y, height, r.finoA];
        near.length = 0;
        for (let k = 0; k < lanes.length; k++) {
          const d = dist(lanes[k]!.bounds);
          laneDist[k] = d;
          if (d < r.finoA + RECOUNT) near.push(k);
        }
        near.sort((a, b) => laneDist[a]! - laneDist[b]!);
      }
      let n = 0;
      const cap = Math.min(r.inMovimento, maxMoving);
      let colorsChanged = false;
      const reach2 = r.finoA * r.finoA - height * height;
      for (const k of near) {
        if (n >= cap) break;
        const lane = lanes[k]!;
        for (let i = 0; i < lane.starts.length && n < cap; i++) {
          const c = carOnLane(lane, i, time, spot);
          const dx = c.x - x;
          const dy = c.y - y;
          if (dx * dx + dy * dy > reach2) continue;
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
      // Alla scheda grafica solo le matrici usate.
      traffic.instanceMatrix.clearUpdateRanges();
      traffic.instanceMatrix.addUpdateRange(0, n * 16);
      traffic.instanceMatrix.needsUpdate = true;
      if (colorsChanged && traffic.instanceColor) traffic.instanceColor.needsUpdate = true;
    },
    moving: () => moving,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
