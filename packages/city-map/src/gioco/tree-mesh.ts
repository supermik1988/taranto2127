/**
 * Gli alberi in three.js (C4d): per ogni riquadro e sagoma un oggetto a istanze, costruito a piccoli
 * passi quando la telecamera è ferma. Le istanze sono in un ordine mescolato fisso: da lontano se ne
 * disegna solo la prima parte, che resta sparsa in modo uniforme su tutto il riquadro.
 * Skill: `threejs-materials-lighting`, `performance-optimization`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boundsDistance, type Bounds } from './buildings.js';
import { patchHash } from './crops.js';
import { TREE_KINDS, type TreeKind, type TreePlanner, type TreeTile } from './trees.js';

/** Le regole di `stile-citta.json` per disegnare gli alberi. */
export interface TreeLook {
  alberi: {
    colori: { ulivo: string; pino: string; latifoglia: string; tronco: string };
    /** Da lontano: quota di alberi disegnati al limite della distanza. */
    lontani: number;
    /** Metri di tronco sotto terra: sul pendio l'albero non resta sospeso. */
    sottoTerra: number;
    /** Alberi scritti nella scheda grafica a ogni passo della costruzione. */
    istanzePerPasso: number;
  };
}

/** Distanze per livello di dettaglio, in metri. */
export interface TreeRanges {
  /** Fin qui tutti gli alberi. */
  pieni: number;
  /** Oltre, nessuno; in mezzo una quota che scende fino a `lontani`. */
  finoA: number;
  /** Ombre degli alberi fin qui (0: nessuna). */
  ombre: number;
}

/** Quota di alberi da disegnare a distanza `d` dal riquadro. */
export function shownShare(d: number, r: TreeRanges, far: number): number {
  if (d >= r.finoA) return 0;
  if (d <= r.pieni) return 1;
  return 1 + ((far - 1) * (d - r.pieni)) / (r.finoA - r.pieni);
}

/** Un ordine mescolato fisso degli `n` alberi di un riquadro. */
export function shuffledOrder(n: number, key: string): Uint32Array {
  let salt = 0;
  for (let i = 0; i < key.length; i++) salt = (salt * 31 + key.charCodeAt(i)) | 0;
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  // Fisher-Yates con il caso fisso del riquadro.
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(patchHash(i, salt) * (i + 1));
    const t = order[i]!;
    order[i] = order[j]!;
    order[j] = t;
  }
  return order;
}

const color = (hex: string) => new THREE.Color(hex);

/** Colora tutti i vertici di una geometria. */
function painted(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  if (out !== g) g.dispose();
  const c = color(hex);
  const n = out.attributes['position']!.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.deleteAttribute('uv');
  return out;
}

/**
 * Le tre sagome, alte 1 (l'istanza le scala all'altezza vera), con la base sull'origine: tronco a
 * tre facce e chioma a venti facce, in tutto 26 triangoli; `simple` (telefono) chioma a otto facce,
 * in tutto 14.
 */
export function treeGeometry(kind: TreeKind, c: TreeLook['alberi']['colori'], simple = false): THREE.BufferGeometry {
  const crown = () => (simple ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0));
  const trunkOf = (r: number, h: number) => painted(new THREE.CylinderGeometry(r * 0.75, r, h, 3, 1, true).translate(0, h / 2, 0), c.tronco);
  let parts: THREE.BufferGeometry[];
  if (kind === 0) {
    // Ulivo: basso e largo, chioma grigioverde schiacciata.
    parts = [trunkOf(0.07, 0.45), painted(crown().scale(0.5, 0.3, 0.5).translate(0, 0.68, 0), c.ulivo)];
  } else if (kind === 1) {
    // Pino a ombrello: tronco alto e chioma piatta e larga in cima.
    parts = [trunkOf(0.035, 0.8), painted(crown().scale(0.42, 0.14, 0.42).translate(0, 0.84, 0), c.pino)];
  } else {
    // Latifoglia: chioma tonda.
    parts = [trunkOf(0.045, 0.45), painted(crown().scale(0.36, 0.36, 0.36).translate(0, 0.64, 0), c.latifoglia)];
  }
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export interface TreeLayer {
  group: THREE.Group;
  /**
   * Costruisce i riquadri che mancano per `budgetMs` millesimi, poi accende e spegne per distanza
   * dalla telecamera (x, y sulla mappa, `height` metri sopra il suolo).
   */
  update(x: number, y: number, height: number, ranges: TreeRanges, budgetMs: number, releaseAt: number): void;
  stats(): { built: number; pending: number; trees: number };
  dispose(): void;
}

interface Slot {
  key: string;
  bounds: Bounds;
  meshes: THREE.InstancedMesh[] | null;
  /** Costruzione in corso, a passi: prima gli alberi, poi le istanze a blocchi. */
  steps: Generator<void, { meshes: THREE.InstancedMesh[]; count: number }, void> | null;
  d: number;
  trees: number;
}

export function createTrees(planner: TreePlanner, look: TreeLook, heightAt: (x: number, y: number) => number, simple = false): TreeLayer {
  const group = new THREE.Group();
  group.name = 'alberi';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const geometries = TREE_KINDS.map((k) => treeGeometry(k, look.alberi.colori, simple));
  const slots: Slot[] = planner.keys().map(({ key, bounds }) => ({ key, bounds, meshes: null, steps: null, d: Infinity, trees: 0 }));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const tint = new THREE.Color();
  let lastRange = 0;

  /** Un riquadro intero a passi: gli alberi dal pianificatore, poi le istanze a blocchi. */
  function* build(key: string): Generator<void, { meshes: THREE.InstancedMesh[]; count: number }, void> {
    const t: TreeTile = yield* planner.steps(key);
    const out: THREE.InstancedMesh[] = [];
    const block = look.alberi.istanzePerPasso;
    for (const kind of TREE_KINDS) {
      const list = t.trees[kind];
      const n = list.length / 5;
      if (n === 0) continue;
      const mesh = new THREE.InstancedMesh(geometries[kind]!, material, n);
      const order = shuffledOrder(n, `${t.key}:${kind}`);
      for (let i = 0; i < n; i++) {
        if (i > 0 && i % block === 0) yield;
        const o = order[i]! * 5;
        const [x, y, tall, shade, angle] = [list[o]!, list[o + 1]!, list[o + 2]!, list[o + 3]!, list[o + 4]!];
        pos.set(x, heightAt(x, y) - look.alberi.sottoTerra, -y);
        q.setFromAxisAngle(up, angle);
        scale.set(tall, tall, tall);
        mesh.setMatrixAt(i, m4.compose(pos, q, scale));
        mesh.setColorAt(i, tint.setScalar(shade));
      }
      mesh.computeBoundingSphere();
      mesh.name = `alberi-${t.key}-${kind}`;
      mesh.receiveShadow = true;
      // Prima del terreno, come edifici e strade: gli alberi lo coprono e la scheda risparmia pixel.
      mesh.renderOrder = -0.3;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrixWorld(true);
      mesh.matrixWorldAutoUpdate = false;
      mesh.visible = false;
      out.push(mesh);
      yield;
    }
    for (const m of out) group.add(m);
    return { meshes: out, count: t.count };
  }

  const release = (s: Slot) => {
    for (const m of s.meshes ?? []) {
      group.remove(m);
      m.dispose(); // libera le istanze; geometria e materiale sono condivisi
    }
    s.meshes = null;
    s.trees = 0;
  };

  return {
    group,
    update: (x, y, height, ranges, budgetMs, releaseAt) => {
      lastRange = ranges.finoA;
      for (const s of slots) s.d = Math.hypot(boundsDistance(s.bounds, x, y), Math.max(0, height));
      // Costruzione: prima i riquadri più vicini, a passi, finché c'è tempo.
      if (budgetMs > 0) {
        const start = performance.now();
        const waiting = slots.filter((s) => s.meshes === null && s.d < ranges.finoA).sort((a, b) => a.d - b.d);
        for (const s of waiting) {
          s.steps ??= build(s.key);
          let r = s.steps.next();
          while (!r.done && performance.now() - start < budgetMs) r = s.steps.next();
          if (!r.done) break;
          s.steps = null;
          s.meshes = r.value.meshes;
          s.trees = r.value.count;
          if (performance.now() - start >= budgetMs) break;
        }
      }
      for (const s of slots) {
        if (s.meshes === null) continue;
        if (s.d > ranges.finoA * releaseAt) {
          release(s);
          continue;
        }
        const share = shownShare(s.d, ranges, look.alberi.lontani);
        for (const m of s.meshes) {
          const n = m.instanceMatrix.count;
          m.count = Math.ceil(n * share);
          m.visible = m.count > 0;
          m.castShadow = s.d < ranges.ombre;
        }
      }
    },
    stats: () => ({
      built: slots.filter((s) => s.meshes !== null).length,
      pending: slots.filter((s) => s.meshes === null && s.d < lastRange).length,
      trees: slots.reduce((n, s) => n + s.trees, 0),
    }),
    dispose: () => {
      for (const s of slots) {
        // Un riquadro a metà: le istanze già fatte non sono nel gruppo, si chiude il generatore.
        s.steps?.return({ meshes: [], count: 0 });
        release(s);
      }
      for (const g of geometries) g.dispose();
      material.dispose();
    },
  };
}
