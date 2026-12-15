/**
 * Pontili, barche, frangiflutti e pali delle cozze in three.js (C4d). Pontili e scogliere sono un
 * oggetto solo ciascuno; pali, barche e pali delle cozze sono istanze. I pali delle cozze sono
 * tanti e sottili: si accendono a riquadri, solo vicino alla telecamera.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boundsDistance } from './buildings.js';
import { patchHash } from './crops.js';
import type { Flat, Harbour, HarbourStyle, PoleTile } from './harbour.js';
import { shownShare, shuffledOrder } from './tree-mesh.js';

export interface HarbourLayer {
  group: THREE.Group;
  /** Accende i riquadri di pali delle cozze entro `poles` metri dalla telecamera. */
  update(x: number, y: number, height: number, poles: number): void;
  dispose(): void;
}

function flatGeometry(f: Flat): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(f.normals, 3));
  g.computeBoundingSphere();
  return g;
}

/** Lo scafo, lungo 1 sull'asse x con la prua verso +x: corpo, prua a punta e una cabina. */
export function boatGeometry(wide: number): { hull: THREE.BufferGeometry; deck: THREE.BufferGeometry } {
  const h = 0.11;
  const body = new THREE.BoxGeometry(0.72, h, wide).translate(-0.14, h / 2 - 0.04, 0);
  // Prua: un prisma a punta.
  const bow = new THREE.BufferGeometry();
  const [x0, x1, z] = [0.22, 0.5, wide / 2];
  const y0 = -0.04;
  const y1 = h - 0.04;
  // prettier-ignore
  const v = [
    x0, y0, z, x1, y1, 0, x0, y1, z,   x0, y0, -z, x0, y1, -z, x1, y1, 0,
    x0, y0, z, x0, y0, -z, x1, y1, 0,  x0, y1, z, x1, y1, 0, x0, y1, -z,
  ];
  bow.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  bow.computeVertexNormals();
  const flatBody = body.toNonIndexed();
  flatBody.deleteAttribute('uv');
  const hull = mergeGeometries([flatBody, bow])!;
  body.dispose();
  flatBody.dispose();
  bow.dispose();
  hull.deleteAttribute('uv');
  hull.computeBoundingSphere();
  const deck = new THREE.BoxGeometry(0.22, 0.07, wide * 0.7).translate(-0.12, h - 0.04 + 0.035, 0);
  deck.deleteAttribute('uv');
  return { hull, deck };
}

export function createHarbour(h: Harbour, poleTiles: readonly PoleTile[], s: HarbourStyle): HarbourLayer {
  const group = new THREE.Group();
  group.name = 'porti';
  const disposables: { dispose(): void }[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  // Impalcato dei pontili, con i pali sotto.
  if (h.decks.positions.length > 0) {
    const g = flatGeometry(h.decks);
    const m = new THREE.MeshLambertMaterial({ color: s.pontili.colore, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'pontili';
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(g, m);
  }
  if (h.piles.length > 0) {
    const tall = s.pontili.alto + s.pontili.paliSotto;
    const g = new THREE.BoxGeometry(0.25, tall, 0.25).translate(0, s.pontili.alto - tall / 2, 0);
    const m = new THREE.MeshLambertMaterial({ color: s.pontili.pali });
    const mesh = new THREE.InstancedMesh(g, m, h.piles.length);
    h.piles.forEach(([x, y], i) => mesh.setMatrixAt(i, m4.compose(pos.set(x, 0, -y), q.identity(), one)));
    mesh.computeBoundingSphere();
    mesh.name = 'pontili-pali';
    group.add(mesh);
    disposables.push(g, m, mesh);
  }

  // Barche: scafo colorato per istanza e cabina chiara.
  if (h.boats.length > 0) {
    const { hull, deck } = boatGeometry(s.barche.larghe);
    const hullMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const deckMat = new THREE.MeshLambertMaterial({ color: s.barche.coperta });
    const hulls = new THREE.InstancedMesh(hull, hullMat, h.boats.length);
    const decks = new THREE.InstancedMesh(deck, deckMat, h.boats.length);
    const colors = s.barche.scafi.map((c) => new THREE.Color(c));
    const size = new THREE.Vector3();
    h.boats.forEach((b, i) => {
      q.setFromAxisAngle(up, b.angle);
      size.set(b.length, b.length, b.length);
      m4.compose(pos.set(b.x, 0, -b.y), q, size);
      hulls.setMatrixAt(i, m4);
      decks.setMatrixAt(i, m4);
      hulls.setColorAt(i, colors[b.hull]!);
    });
    for (const x of [hulls, decks]) {
      x.computeBoundingSphere();
      x.castShadow = true;
      group.add(x);
    }
    hulls.name = 'barche';
    decks.name = 'barche-cabine';
    disposables.push(hull, deck, hullMat, deckMat, hulls, decks);
  }

  // Scogliere: un colore di pietra che cambia un poco da faccia a faccia.
  if (h.rocks.positions.length > 0) {
    const g = flatGeometry(h.rocks);
    const base = new THREE.Color(s.frangiflutti.colore);
    const n = h.rocks.positions.length / 3;
    const colors = new Float32Array(n * 3);
    for (let t = 0; t < n; t += 3) {
      const k = 0.82 + 0.3 * patchHash(Math.round(h.rocks.positions[t * 3]! * 2), Math.round(h.rocks.positions[t * 3 + 2]! * 2));
      for (let v = 0; v < 3; v++) colors.set([base.r * k, base.g * k, base.b * k], (t + v) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'frangiflutti';
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(g, m);
  }

  // Pali delle cozze: un oggetto a istanze per riquadro.
  const c = s.cozze;
  const pole = new THREE.BoxGeometry(c.grosso, c.alti + c.sotto, c.grosso).translate(0, c.alti - (c.alti + c.sotto) / 2, 0);
  pole.deleteAttribute('uv');
  const poleMat = new THREE.MeshLambertMaterial({ color: c.colore });
  disposables.push(pole, poleMat);
  // La corda: lunga 1 sull'asse x, scalata alla lunghezza del filare, appena sopra l'acqua.
  const rope = new THREE.BoxGeometry(1, 0.3, 0.55).translate(0, 0.1, 0);
  rope.deleteAttribute('uv');
  const ropeMat = new THREE.MeshLambertMaterial({ color: c.corde });
  disposables.push(rope, ropeMat);
  const size = new THREE.Vector3();
  const poleMeshes = poleTiles.map((t) => {
    const meshes: { mesh: THREE.InstancedMesh; n: number }[] = [];
    // Ordine mescolato fisso: da lontano se ne disegna solo la prima parte, sparsa sul riquadro.
    const n = t.poles.length / 2;
    if (n > 0) {
      const poles = new THREE.InstancedMesh(pole, poleMat, n);
      const order = shuffledOrder(n, `pali:${t.key}`);
      for (let i = 0; i < n; i++) poles.setMatrixAt(i, m4.compose(pos.set(t.poles[2 * order[i]!]!, 0, -t.poles[2 * order[i]! + 1]!), q.identity(), one));
      poles.name = `cozze-pali-${t.key}`;
      meshes.push({ mesh: poles, n });
    }
    const r = t.rows.length / 4;
    if (r > 0) {
      const ropes = new THREE.InstancedMesh(rope, ropeMat, r);
      const order = shuffledOrder(r, `filari:${t.key}`);
      for (let i = 0; i < r; i++) {
        const o = order[i]! * 4;
        q.setFromAxisAngle(up, t.rows[o + 2]!);
        ropes.setMatrixAt(i, m4.compose(pos.set(t.rows[o]!, 0, -t.rows[o + 1]!), q, size.set(t.rows[o + 3]!, 1, 1)));
      }
      ropes.name = `cozze-filari-${t.key}`;
      meshes.push({ mesh: ropes, n: r });
    }
    for (const { mesh } of meshes) {
      mesh.computeBoundingSphere();
      mesh.visible = false;
      group.add(mesh);
      disposables.push(mesh);
    }
    return { meshes, bounds: t.bounds };
  });

  group.updateMatrixWorld(true);
  for (const o of group.children) o.matrixWorldAutoUpdate = false;
  return {
    group,
    update: (x, y, height, poles) => {
      const share = { pieni: poles * s.cozze.pieniFinoA, finoA: poles, ombre: 0 };
      for (const p of poleMeshes) {
        const part = shownShare(Math.hypot(boundsDistance(p.bounds, x, y), Math.max(0, height)), share, s.cozze.lontani);
        for (const { mesh, n } of p.meshes) {
          mesh.count = Math.ceil(n * part);
          mesh.visible = mesh.count > 0;
        }
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
