/**
 * Il suolo della vista nuova: maglia del terreno, piano di sfondo fino all'orizzonte e mare piatto a
 * quota zero, tutti colorati dallo stesso shader. La terra prende i colori della carta delle colture
 * (C4a), il mare passa dall'azzurro di riva al blu del largo secondo la distanza dalla riva.
 */
import * as THREE from 'three';
import { cropColors, type UrbanGround } from './crops.js';
import { linear } from './glsl.js';
import type { SquareGrid } from './sea.js';
import { GROUND_COLORS as G, GROUND_FILL, OUTSIDE_PLAY, SEA_COLORS as S, SEA_DEPTH_METERS } from './settings.js';
import type { CellGrid, Rect, TerrainMesh } from './terrain.js';

/** Una griglia a byte già pronta: valori, e la griglia che li dispone. */
export interface ByteMap {
  bytes: Uint8Array<ArrayBuffer>;
  grid: SquareGrid;
}

export interface GroundInput {
  mesh: TerrainMesh;
  play: Rect;
  /** Codici della carta delle colture (riga 0 a nord) e la sua griglia. */
  crops: { codes: Uint8Array; grid: CellGrid };
  /** Distanza dalla riva vicino (zona delle mappe) e lontano (tutto il terreno). */
  seaNear: ByteMap;
  seaFar: ByteMap;
  grain: boolean;
  /** Colori del suolo di città dove è costruito (C4c). */
  urban?: UrbanGround;
  /** Filtro anisotropo dei colori delle colture (campi nitidi in obliquo). */
  anisotropy: number;
}

function byteTexture(bytes: Uint8Array<ArrayBuffer>, width: number, height: number): THREE.DataTexture {
  const t = new THREE.DataTexture(bytes, width, height, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** Riquadro (ovest, sud, larghezza, altezza) di una griglia a righe da sud. */
const squareRect = (g: SquareGrid) => new THREE.Vector4(g.x0, g.y0, g.cols * g.cell, g.rows * g.cell);

/** Lato della trama di rumore: si ripete ogni 256 maglie (12,8 km alla scala della riva). */
export const NOISE_SIZE = 256;
/** Valori casuali ripetibili, uno per maglia: lo shader li legge invece di ricalcolarli per ogni punto. */
export function noiseBytes(size = NOISE_SIZE): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size * size);
  let state = 0x9e3779b9;
  for (let k = 0; k < bytes.length; k++) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    bytes[k] = (t ^ (t >>> 14)) >>> 24;
  }
  return bytes;
}

/** Quanto il rumore può spostare la riva, in metri per lato: oltre, terra o mare sono già certi. */
const SHORE_WOBBLE_METERS = 8;

/** Rumore letto dalla trama: una lettura al posto di quattro calcoli per ottava (C5). */
const GROUND_NOISE = /* glsl */ `
uniform sampler2D tNoise;
float gnoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  return texture2D(tNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${NOISE_SIZE.toFixed(1)}).r;
}
float gfbm(vec2 p) {
  return (0.5 * gnoise(p) + 0.25 * gnoise(p * 2.03 + 17.1) + 0.125 * gnoise(p * 4.1209 + 51.813)) / 0.875;
}`;

const FRAGMENT = /* glsl */ `
vec2 p = vec2(vWorld.x, -vWorld.z);
float fwp = fwidth(p.x);
// Distanza dalla riva: vicino dalla mappa fine, lontano da quella larga; si fondono a 300 m dal bordo.
vec2 uvN = (p - uSeaNearRect.xy) / uSeaNearRect.zw;
vec2 edgeN = min(uvN, 1.0 - uvN) * uSeaNearRect.zw;
float inNear = smoothstep(0.0, 300.0, min(edgeN.x, edgeN.y));
vec2 uvF = (p - uSeaFarRect.xy) / uSeaFarRect.zw;
vec2 edgeF = min(uvF, 1.0 - uvF) * uSeaFarRect.zw;
float sdfFar = (min(edgeF.x, edgeF.y) > 0.0) ? (texture2D(tSeaFar, uvF).r * 255.0 - 128.0) * 2.0 : -254.0;
float sdf = mix(sdfFar, (texture2D(tSeaNear, uvN).r * 255.0 - 128.0) * 2.0, inNear);
vec2 uvC = vec2((p.x - uCropRect.x) / uCropRect.z, 1.0 - (uCropRect.y - p.y) / uCropRect.w);
// Da vicino i bordi dei campi sono un po' mossi; da lontano non si vede e non si calcola.
if (fwp < 3.0) uvC += (vec2(gnoise(p * 0.05), gnoise(p * 0.05 + 17.0)) - 0.5) * 1.2 * uCropCell / uCropRect.zw;
float inCrops = step(0.0, uvC.x) * step(uvC.x, 1.0) * step(0.0, uvC.y) * step(uvC.y, 1.0);
vec4 crop = texture2D(tCropColors, uvC);
// La riva un po' mossa, tranne dove è costruito (moli e banchine restano dritti).
float built = crop.a * inCrops;
#ifdef WATER_ONLY
// Terra certa: il mare qui non si vede, inutile calcolarlo.
if (sdf < -${(SHORE_WOBBLE_METERS + 1).toFixed(1)}) discard;
#endif
// Al largo il rumore si spegne sfumando (di colpo si vedrebbe una linea nell'acqua) e non si calcola.
float wobble = 1.0 - smoothstep(${(SHORE_WOBBLE_METERS + 1).toFixed(1)}, ${(SHORE_WOBBLE_METERS * 4).toFixed(1)}, sdf);
float f02 = wobble > 0.0 ? gfbm(p * 0.02) : 0.5;
sdf += (f02 - 0.5) * ${(SHORE_WOBBLE_METERS * 2).toFixed(1)} * (1.0 - built) * wobble;
float water = smoothstep(-0.6, 0.6, sdf);
#ifdef WATER_ONLY
if (water < 0.02) discard;
#endif
vec3 col = vec3(0.0);
// La terra si calcola solo dove si vede: sotto il mare pieno la copre l'acqua.
if (water < 0.999) {
  col = mix(${linear(G.meadow)}, crop.rgb, inCrops) * (0.94 + 0.12 * f02);
  if (uGrain > 0.5 && fwp < 3.0) col *= 1.0 + (gnoise(p * 1.7) - 0.5) * 0.12 * (1.0 - smoothstep(0.6, 3.0, fwp));
  // La terra si scurisce appena prima dell'acqua.
  col = mix(col, col * 0.72, smoothstep(-9.0, 0.0, sdf) * (1.0 - built * 0.6));
}
if (water > 0.0) {
  float depth = clamp(sdf / ${SEA_DEPTH_METERS.toFixed(1)}, 0.0, 1.0);
  vec3 w = mix(${linear(S.shore)}, ${linear(S.shallow)}, smoothstep(0.0, 0.25, depth));
  w = mix(w, ${linear(S.deep)}, smoothstep(0.25, 1.0, depth));
#ifdef WATER_ONLY
  w *= 0.92 + 0.08 * gnoise(p * 0.01 + uTime * 0.01);
  float foam = (1.0 - smoothstep(0.0, 3.0 + 2.0 * fwp, sdf)) * smoothstep(0.3, 0.65, gnoise(p * 0.22 + vec2(uTime * 0.35, 0.0)));
  w = mix(w, ${linear(S.foam)}, foam * 0.75);
#endif
  col = mix(col, w, water);
}
bool outside = p.x < uPlay.x || p.y < uPlay.y || p.x > uPlay.z || p.y > uPlay.w;
if (outside) col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), ${OUTSIDE_PLAY.gray.toFixed(3)}) * ${OUTSIDE_PLAY.dim.toFixed(3)};
diffuseColor.rgb = col;
`;

const WAVES = /* glsl */ `
#ifdef WATER_ONLY
if (water > 0.0) {
  // Onde: treni d'onda in direzioni diverse, più deboli da lontano.
  float strength = water * 0.5 / (1.0 + fwp * 1.5);
  vec2 gr = vec2(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float an = 0.7 + fi * 1.37;
    vec2 d = vec2(cos(an), sin(an));
    float k = 0.06 * pow(1.6, fi);
    float ph = dot(d, p) * k + uTime * sqrt(9.8 * k) * 0.7 + fi * 1.7;
    gr += d * cos(ph) * (0.9 / (1.0 + fi));
  }
  vec3 nW = normalize(vec3(-gr.x * strength * 0.12, 1.0, gr.y * strength * 0.12));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
}
#endif`;

export interface Ground {
  group: THREE.Group;
  /** Da chiamare a ogni immagine con il tempo in secondi: muove onde e schiuma. */
  setTime(seconds: number): void;
  /** Se terreno e mare ricevono le ombre: da lontano nessuno ne fa, e cercarle per ogni punto costa. */
  setShadows(on: boolean): void;
  dispose(): void;
}

export function createGround(input: GroundInput): Ground {
  const { crops, seaNear, seaFar, mesh, play } = input;
  // Colori delle colture con le versioni ridotte: una lettura sola, ferma anche da lontano.
  const cropTexture = new THREE.DataTexture(cropColors(crops.codes, crops.grid, input.urban), crops.grid.cols, crops.grid.rows, THREE.RGBAFormat, THREE.UnsignedByteType);
  cropTexture.colorSpace = THREE.SRGBColorSpace;
  cropTexture.magFilter = THREE.LinearFilter;
  cropTexture.minFilter = THREE.LinearMipmapLinearFilter;
  cropTexture.generateMipmaps = true;
  cropTexture.anisotropy = input.anisotropy;
  cropTexture.wrapS = cropTexture.wrapT = THREE.ClampToEdgeWrapping;
  cropTexture.needsUpdate = true;
  const nearTexture = byteTexture(seaNear.bytes, seaNear.grid.cols, seaNear.grid.rows);
  const farTexture = byteTexture(seaFar.bytes, seaFar.grid.cols, seaFar.grid.rows);
  const noiseTexture = byteTexture(noiseBytes(), NOISE_SIZE, NOISE_SIZE);
  noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping;
  const g = crops.grid;
  const uniforms = {
    tCropColors: { value: cropTexture },
    // Riquadro delle colture: bordo ovest, bordo nord, larghezza, altezza.
    uCropRect: { value: new THREE.Vector4(g.x0 - g.stepX / 2, g.y0 + g.stepY / 2, g.stepX * g.cols, g.stepY * g.rows) },
    uCropCell: { value: new THREE.Vector2(g.stepX, g.stepY) },
    tSeaNear: { value: nearTexture },
    uSeaNearRect: { value: squareRect(seaNear.grid) },
    tSeaFar: { value: farTexture },
    uSeaFarRect: { value: squareRect(seaFar.grid) },
    uPlay: { value: new THREE.Vector4(play.minX, play.minY, play.maxX, play.maxY) },
    tNoise: { value: noiseTexture },
    uTime: { value: 0 },
    uGrain: { value: input.grain ? 1 : 0 },
  };

  const material = (waterOnly: boolean) => {
    // La terra è opaca: basta la luce diffusa, molto più leggera. Il mare resta lucido.
    const m = waterOnly ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }) : new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.customProgramCacheKey = () => (waterOnly ? 'gioco-acqua' : 'gioco-suolo');
    if (waterOnly) m.defines = { WATER_ONLY: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWorld;
uniform sampler2D tCropColors; uniform vec4 uCropRect; uniform vec2 uCropCell;
uniform sampler2D tSeaNear; uniform vec4 uSeaNearRect; uniform sampler2D tSeaFar; uniform vec4 uSeaFarRect;
uniform vec4 uPlay; uniform float uTime; uniform float uGrain;
${GROUND_NOISE}`,
        )
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.95, 0.06, water);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${WAVES}`)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
#ifndef WATER_ONLY
totalEmissiveRadiance += diffuseColor.rgb * ${linear(GROUND_FILL.color)} * ${GROUND_FILL.intensity.toFixed(3)};
#endif`,
        );
    };
    return m;
  };

  const groundMaterial = material(false);
  const waterMaterial = material(true);
  const group = new THREE.Group();
  group.name = 'suolo';

  const { positions, indices } = mesh.buffers();
  const terrainGeometry = new THREE.BufferGeometry();
  terrainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  terrainGeometry.setIndex(new THREE.BufferAttribute(indices, 1));
  terrainGeometry.computeVertexNormals();
  terrainGeometry.computeBoundingSphere();
  const terrain = new THREE.Mesh(terrainGeometry, groundMaterial);
  terrain.receiveShadow = true;
  terrain.name = 'terreno';
  terrain.renderOrder = 0;

  // Oltre i dati: un piano appena sotto, fino all'orizzonte.
  const backdropGeometry = new THREE.PlaneGeometry(120_000, 120_000, 1, 1).rotateX(-Math.PI / 2);
  const backdrop = new THREE.Mesh(backdropGeometry, groundMaterial);
  backdrop.position.y = -0.6;
  backdrop.name = 'sfondo';
  backdrop.renderOrder = 2; // dopo terreno e mare: dove lo coprono, la profondità lo scarta

  // Il mare: piatto a quota zero, sopra il fondale del terreno.
  const box = mesh.box;
  const waterGeometry = new THREE.PlaneGeometry(box.maxX - box.minX, box.maxY - box.minY, 1, 1).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.set((box.minX + box.maxX) / 2, 0, -(box.minY + box.maxY) / 2);
  water.receiveShadow = true;
  water.name = 'mare';
  water.renderOrder = 1;

  group.add(terrain, backdrop, water);
  return {
    group,
    setTime: (seconds) => {
      uniforms.uTime.value = seconds;
    },
    setShadows: (on) => {
      terrain.receiveShadow = water.receiveShadow = on;
    },
    dispose: () => {
      for (const x of [terrainGeometry, backdropGeometry, waterGeometry, groundMaterial, waterMaterial, cropTexture, nearTexture, farTexture, noiseTexture]) x.dispose();
    },
  };
}
