/**
 * Strade, lampioni, banchine e palme in three.js (C4c). Le strade sono un oggetto per riquadro con
 * un materiale leggero: mezzeria, strisce pedonali, lastre dei marciapiedi e traversine dei binari
 * le disegna lo shader. Lampioni e palme sono istanze: pochi disegni anche se sono migliaia.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLSL_COMMON, linear } from './glsl.js';
import { boundsDistance } from './buildings.js';
import type { RibbonBuffers, RoadTile } from './roads.js';
import { BUILDING_FILL } from './settings.js';
import type { Waterfront } from './waterfront.js';

export interface StreetColors {
  strade: {
    asfalto: string;
    marciapiedi: string;
    strisce: string;
    lampione: string;
    lampioneAlto: number;
    lampioneMisure: { palo: number; braccio: number; lanterna: number[] };
    binari: string;
    segni: { mezzeriaOgni: number; mezzeriaLarga: number; strisceDa: number; strisceA: number; strisciaOgni: number; lastreOgni: number; traversineOgni: number };
  };
  mare: {
    banchina: { colore: string; muro: string };
    balaustra: { colore: string; colonnineOgni: number };
    palme: { chioma: string; tronco: string; troncoRaggi: number[]; chiomaLarga: number; chiomaAlta: number };
  };
  facciate: { sfumaDa: number; sfumaA: number };
}

const f = (v: number) => v.toFixed(4);
const fill = `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${linear(BUILDING_FILL.color)} * ${BUILDING_FILL.intensity.toFixed(3)};`;

function roadMaterial(s: StreetColors): THREE.MeshLambertMaterial {
  const g = s.strade.segni;
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.customProgramCacheKey = () => 'gioco-strade';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 strip;\nattribute vec4 kind;\nvarying vec4 vStrip;\nvarying vec4 vKind;\nvarying vec3 vWorldS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrip = strip;\nvKind = kind;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldS = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vStrip;\nvarying vec4 vKind;\nvarying vec3 vWorldS;\n${GLSL_COMMON}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
float k = vKind.x, cls = vKind.y;
float along = vStrip.x, across = vStrip.y, width = vStrip.z, left = vStrip.w;
float detail = 1.0 - smoothstep(${f(s.facciate.sfumaDa)}, ${f(s.facciate.sfumaA)}, length(vViewPosition));
vec3 col;
if (k < 0.5) {
  col = ${linear(s.strade.asfalto)};
  if (detail > 0.0) col *= 0.95 + 0.08 * noise(vWorldS.xz * 0.5);
  float centre = step(abs(across - 0.5) * width, ${f(g.mezzeriaLarga)}) * step(cls, 2.5) * step(0.5, fract(along / ${f(g.mezzeriaOgni)}));
  float ends = max(step(${f(g.strisceDa)}, along) * step(along, ${f(g.strisceA)}) * vKind.z, step(${f(g.strisceDa)}, left) * step(left, ${f(g.strisceA)}) * vKind.w);
  float zebra = ends * step(1.5, cls) * step(cls, 4.5) * step(0.5, fract(across * width / ${f(g.strisciaOgni)}));
  col = mix(col, ${linear(s.strade.strisce)}, max(centre, zebra) * detail);
} else if (k < 1.5) {
  col = ${linear(s.strade.marciapiedi)} * (0.95 + 0.08 * step(0.5, fract(along / ${f(g.lastreOgni)})) * detail);
} else {
  col = ${linear(s.strade.binari)};
  col = mix(col, col * 0.7, step(0.55, fract(along / ${f(g.traversineOgni)})) * detail);
  col = mix(col, vec3(0.55), step(abs(abs(across - 0.5) - 0.22), 0.03) * detail);
}
diffuseColor.rgb = col;`,
      )
      .replace('#include <emissivemap_fragment>', fill);
  };
  return m;
}

/** Il lampione: palo, braccio e lanterna, in piedi sull'origine, braccio verso +x. */
function lampGeometry(height: number, m: StreetColors['strade']['lampioneMisure']): THREE.BufferGeometry {
  const [lw, lh, ld] = [m.lanterna[0]!, m.lanterna[1]!, m.lanterna[2]!];
  const arm0 = m.palo * 0.6;
  const pole = new THREE.BoxGeometry(m.palo, height, m.palo).translate(0, height / 2, 0);
  const arm = new THREE.BoxGeometry(m.braccio, arm0, arm0).translate(m.braccio / 2, height - arm0, 0);
  const head = new THREE.BoxGeometry(lw, lh, ld).translate(m.braccio - lw / 10, height - arm0 - lh, 0);
  const g = mergeGeometries([pole, arm, head])!;
  for (const x of [pole, arm, head]) x.dispose();
  return g;
}

export interface StreetLayer {
  group: THREE.Group;
  triangles: number;
  /** Accende i riquadri di strade entro `roads` metri, marciapiedi e lampioni entro `lamps` metri. */
  update(x: number, y: number, roads: number, lamps: number): void;
  dispose(): void;
}

export function createStreets(tiles: readonly RoadTile[], water: Waterfront, s: StreetColors, heightAt: (x: number, y: number) => number): StreetLayer {
  const group = new THREE.Group();
  group.name = 'strade';
  const material = roadMaterial(s);
  const lampMaterial = new THREE.MeshLambertMaterial({ color: s.strade.lampione });
  const lamp = lampGeometry(s.strade.lampioneAlto, s.strade.lampioneMisure);
  const disposables: { dispose(): void }[] = [material, lampMaterial, lamp];
  const items: { road: THREE.Mesh | null; walks: THREE.Mesh | null; lamps: THREE.InstancedMesh | null; bounds: RoadTile['bounds'] }[] = [];
  const ribbonMesh = (r: RibbonBuffers, name: string): THREE.Mesh | null => {
    if (r.indices.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(r.positions, 3));
    g.setAttribute('strip', new THREE.Float32BufferAttribute(r.strip, 4));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(r.kind, 4));
    g.setIndex(r.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    // Prima del terreno (0), come gli edifici: la strada sta sopra il suolo e lo nasconde.
    mesh.renderOrder = -0.4;
    group.add(mesh);
    disposables.push(g);
    triangles += r.indices.length / 3;
    return mesh;
  };
  let triangles = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const t of tiles) {
    const road = ribbonMesh(t.ribbons, `strade-${t.key}`);
    const walks = ribbonMesh(t.sidewalks, `marciapiedi-${t.key}`);
    let lamps: THREE.InstancedMesh | null = null;
    if (t.lamps.length > 0) {
      lamps = new THREE.InstancedMesh(lamp, lampMaterial, t.lamps.length);
      t.lamps.forEach((l, i) => {
        q.setFromAxisAngle(up, l.angle);
        m4.compose(new THREE.Vector3(l.x, heightAt(l.x, l.y), -l.y), q, new THREE.Vector3(1, 1, 1));
        lamps!.setMatrixAt(i, m4);
      });
      lamps.computeBoundingSphere();
      lamps.castShadow = true;
      lamps.name = `lampioni-${t.key}`;
      group.add(lamps);
      disposables.push(lamps);
      triangles += (lamp.index ? lamp.index.count / 3 : 0) * t.lamps.length;
    }
    items.push({ road, walks, lamps, bounds: t.bounds });
  }

  // Banchine, muri e balaustre: un solo oggetto.
  if (water.quay.positions.length > 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(water.quay.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(water.quay.normals, 3));
    g.setAttribute('quay', new THREE.Float32BufferAttribute(water.quay.kind, 2));
    g.computeBoundingSphere();
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.customProgramCacheKey = () => 'gioco-banchine';
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 quay;\nvarying vec2 vQuay;\nvarying vec3 vWorldQ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuay = quay;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldQ = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vQuay;\nvarying vec3 vWorldQ;')
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
vec3 col = vQuay.x < 0.5 ? ${linear(s.mare.banchina.muro)} * (0.9 + 0.1 * step(0.5, fract(vWorldQ.y / 0.6))) :
           vQuay.x < 1.5 ? ${linear(s.mare.banchina.colore)} * (0.94 + 0.08 * step(0.5, fract((vWorldQ.x + vWorldQ.z) / 1.8))) :
           ${linear(s.mare.balaustra.colore)} * (0.86 + 0.14 * step(0.35, fract(length(vWorldQ.xz) / ${f(s.mare.balaustra.colonnineOgni)})));
diffuseColor.rgb = col;`,
        )
        .replace('#include <emissivemap_fragment>', fill);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'banchine';
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    disposables.push(g, m);
    triangles += water.quay.positions.length / 9;
  }

  // Palme: tronco e chioma come istanze.
  if (water.palms.length > 0) {
    const p = s.mare.palme;
    const trunk = new THREE.CylinderGeometry(p.troncoRaggi[0]!, p.troncoRaggi[1]!, 1, 6).translate(0, 0.5, 0);
    const crown = new THREE.IcosahedronGeometry(1, 0).scale(p.chiomaLarga, p.chiomaAlta, p.chiomaLarga);
    const trunkMat = new THREE.MeshLambertMaterial({ color: s.mare.palme.tronco });
    const crownMat = new THREE.MeshLambertMaterial({ color: s.mare.palme.chioma, flatShading: true });
    const trunks = new THREE.InstancedMesh(trunk, trunkMat, water.palms.length);
    const crowns = new THREE.InstancedMesh(crown, crownMat, water.palms.length);
    water.palms.forEach((p, i) => {
      trunks.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.h, -p.y), q.identity(), new THREE.Vector3(1, p.tall, 1)));
      crowns.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.h + p.tall, -p.y), q.setFromAxisAngle(up, p.x * 0.7), new THREE.Vector3(1, 1, 1)));
    });
    for (const x of [trunks, crowns]) {
      x.computeBoundingSphere();
      x.castShadow = true;
      group.add(x);
    }
    trunks.name = 'palme-tronchi';
    crowns.name = 'palme-chiome';
    disposables.push(trunk, crown, trunkMat, crownMat, trunks, crowns);
    triangles += water.palms.length * ((trunk.index?.count ?? 0) / 3 + (crown.index?.count ?? crown.attributes['position']!.count) / 3);
  }

  return {
    group,
    triangles,
    update: (x, y, roads, lamps) => {
      for (const it of items) {
        const d = boundsDistance(it.bounds, x, y);
        if (it.road) it.road.visible = d < roads;
        if (it.lamps) it.lamps.visible = d < lamps;
        if (it.walks) it.walks.visible = d < lamps;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
