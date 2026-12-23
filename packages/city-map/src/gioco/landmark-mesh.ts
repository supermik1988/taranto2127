/**
 * I luoghi simbolo in three.js (C4e): un oggetto solo, sempre acceso. Sono pochi triangoli e
 * sono i punti di riferimento della città: si vedono da ogni distanza.
 */
import * as THREE from 'three';
import { linear } from './glsl.js';
import type { LandmarkBuffers } from './landmarks.js';
import { BUILDING_FILL } from './settings.js';

export interface LandmarkLayer {
  group: THREE.Group;
  /** Triangoli dei luoghi simbolo. */
  triangles: number;
  /** Fanno ombra solo con la telecamera vicina, come gli edifici: `shadows` è vero se lo si vuole. */
  update(shadows: boolean): void;
  dispose(): void;
}

/** Colori per vertice, due facce, con la stessa luce di riempimento degli edifici. `key` distingue il programma. */
export function filledMaterial(key: string): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${linear(BUILDING_FILL.color)} * ${BUILDING_FILL.intensity.toFixed(3)};`,
    );
  };
  return material;
}

export function createLandmarks(b: LandmarkBuffers): LandmarkLayer {
  const group = new THREE.Group();
  group.name = 'simboli';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
  geometry.computeBoundingSphere();
  // Due facce: ogni triangolo porta la normale del suo verso (vedi `landmarks.ts`).
  // La stessa luce di riempimento degli edifici: i luoghi simbolo non devono sembrare più scuri.
  const material = filledMaterial('gioco-simboli');
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.updateMatrixWorld(true);
  group.matrixWorldAutoUpdate = false;
  return {
    group,
    triangles: b.positions.length / 9,
    update: (shadows) => {
      mesh.castShadow = shadows;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
