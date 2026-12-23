/**
 * Gli edifici in three.js: un oggetto per riquadro, un solo materiale leggero. Finestre,
 * cornici, balconi a nastro, persiane, negozi con le tende, coppi e lamiere li disegna lo shader
 * dalle coordinate della facciata: niente triangoli in più. Da lontano le facciate diventano pulite.
 */
import * as THREE from 'three';
import { FACADE, PART, boundsDistance, type Floats, type TileBuffers, type TileBuilder, type TileGroup } from './buildings.js';
import { GLSL_COMMON, linear } from './glsl.js';
import { BUILDING_FILL } from './settings.js';

/** Colori e misure delle facciate, da `stile-citta.json`. */
export interface FacadeStyle {
  colori: { vetri: string; cornici: string; persiane: string[]; tende: string[]; zoccolo: number };
  facciate: { finestraOgni: number; finestraLarga: number; finestraAlta: number[]; ottocentoAlta: number[]; nastroAlto: number; sfumaDa: number; sfumaA: number };
  misure: { lamieraOgni: number; tendeOgni: number };
}

/** Normali in byte con segno (−127…127 = −1…1): un quarto della memoria dei float. */
function toNormalBytes(v: Floats): Int8Array<ArrayBuffer> {
  const src = v.view();
  const out = new Int8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.max(-1, Math.min(1, src[i]!)) * 127);
  return out;
}

/** Colori in byte (0…255 = 0…1). */
function toColorBytes(v: Floats): Uint8Array<ArrayBuffer> {
  const src = v.view();
  const out = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.max(0, Math.min(1, src[i]!)) * 255);
  return out;
}

/** Parte, facciata, caso (0…1 → 0…255) e negozi in un byte ciascuno: lo shader divide il caso per 255. */
function toInfoBytes(v: Floats): Uint8Array<ArrayBuffer> {
  const src = v.view();
  const out = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = i % 4 === 2 ? Math.round(src[i]! * 255) : src[i]!;
  return out;
}

const f = (v: number) => v.toFixed(4);

function fragment(s: FacadeStyle): string {
  const c = s.colori;
  const k = s.facciate;
  const shutters = c.persiane.map(linear);
  const awnings = c.tende.map(linear);
  const choose = (list: string[], seed: string) =>
    list.map((v, i) => (i === list.length - 1 ? v : `${seed} < ${f((i + 1) / list.length)} ? ${v} : `)).join('');
  return /* glsl */ `
vec3 col = diffuseColor.rgb;
float part = vInfo.x, fstyle = vInfo.y, seed = vInfo.z / 255.0, shops = vInfo.w;
float dist = length(vViewPosition);
float detail = 1.0 - smoothstep(${f(k.sfumaDa)}, ${f(k.sfumaA)}, dist);
if (part < 0.5) {
  float u = vFacade.x, v = vFacade.y, top = vFacade.z, fh = vFacade.w;
  col *= mix(1.0, ${f(c.zoccolo)}, step(v, 0.9));
  if (fstyle > 2.5) {
    // Capannone: lamiera ondulata.
    col *= 1.0 - 0.08 * detail * step(0.5, fract(u / ${f(s.misure.lamieraOgni)}));
  } else if (detail > 0.0) {
    float fl = floor(v / fh), fv = fract(v / fh);
    float cu = fract(u / ${f(k.finestraOgni)});
    float halfW = ${f(k.finestraLarga * 0.5 / k.finestraOgni)};
    vec2 win = fstyle > 1.5 ? vec2(${f(k.ottocentoAlta[0]!)}, ${f(k.ottocentoAlta[1]!)}) : vec2(${f(k.finestraAlta[0]!)}, ${f(k.finestraAlta[1]!)});
    float upper = step(1.0, fl) * step(v, top - 0.7);
    float ax = abs(cu - 0.5);
    float inWin = step(ax, halfW) * step(win.x, fv) * step(fv, win.y) * upper;
    float inFrame = step(ax, halfW + ${f(0.08 / k.finestraOgni)}) * step(win.x - 0.05, fv) * step(fv, win.y + 0.05) * upper;
    if (fstyle > 1.5) {
      // Palazzo ottocentesco: persiane, fascia tra i piani, cornicione.
      vec3 shutter = ${choose(shutters, 'seed')};
      float side = step(halfW, ax) * step(ax, halfW * 1.75) * step(win.x, fv) * step(fv, win.y) * upper;
      col = mix(col, shutter, side * detail);
      col = mix(col, ${linear(c.cornici)}, step(fv, 0.06) * step(1.0, fl) * 0.7 * detail);
      col = mix(col, ${linear(c.cornici)}, step(top - 0.8, v) * detail);
    } else if (fstyle > 0.5) {
      // Balconi a nastro: soletta e ringhiera a ogni piano.
      float band = step(fv, 0.1) * step(1.0, fl) * step(v, top - 0.7);
      float rail = step(0.1, fv) * step(fv, ${f(k.nastroAlto / 3.2)}) * step(1.0, fl) * step(v, top - 0.7);
      col = mix(col, ${linear(c.cornici)}, band * detail);
      col = mix(col, col * 0.7, rail * step(0.75, fract(u / 0.35)) * detail);
      col = mix(col, col * 0.55, rail * step(fv, 0.14) * detail);
    }
    col = mix(col, ${linear(c.cornici)}, inFrame * detail);
    col = mix(col, ${linear(c.vetri)} * (0.8 + 0.35 * fv), inWin * detail);
    if (shops > 0.5 && fl < 1.0) {
      // Piano terra con i negozi: vetrine e tende colorate.
      float shop = step(abs(cu - 0.5), 0.36) * step(0.08, fv) * step(fv, 0.66);
      col = mix(col, ${linear(c.vetri)} * 0.75, shop * detail);
      vec3 awning = ${choose(awnings, `fract(seed * 7.0 + floor(u / ${f(s.misure.tendeOgni)}) * 0.37)`)};
      float tent = step(abs(cu - 0.5), 0.42) * step(0.7, fv) * step(fv, 0.86);
      col = mix(col, mix(awning, vec3(1.0), step(0.5, fract(u * 1.4)) * 0.6), tent * detail);
    }
  }
} else if (part < 1.5) {
  // Tetto piano: guaina chiara con le macchie dell'uso (da lontano non si vedono: niente conto).
  if (detail > 0.0) col *= 0.94 + 0.1 * noise(vec2(vWorldB.x, vWorldB.z) * 0.35);
} else if (part < 2.5) {
  col = mix(col, ${linear(c.cornici)}, 0.35);
} else if (part < 3.5) {
  // Coppi: file orizzontali lungo la falda.
  col *= 0.88 + 0.14 * step(0.5, fract(vWorldB.y * 4.0)) * detail;
  if (detail > 0.0) col *= 1.0 + 0.04 * noise(vWorldB.xz * 0.8);
} else if (part < 4.5) {
  // Tetto del capannone: lamiera a greche.
  col *= 0.9 + 0.1 * step(0.5, fract((vWorldB.x + vWorldB.z) / 1.6)) * detail;
}
diffuseColor.rgb = col;
`;
}

export function buildingMaterial(s: FacadeStyle): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'gioco-edifici';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 facade;\nattribute vec4 info;\nvarying vec4 vFacade;\nvarying vec4 vInfo;\nvarying vec3 vWorldB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;\nvInfo = info;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldB = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vFacade;\nvarying vec4 vInfo;\nvarying vec3 vWorldB;\n${GLSL_COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragment(s)}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${linear(BUILDING_FILL.color)} * ${BUILDING_FILL.intensity.toFixed(3)};`,
      );
  };
  return m;
}

/** La geometria di un riquadro finito. */
export function tileGeometry(b: TileBuffers): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  // Copie della misura giusta: i buffer della costruzione, raddoppiati, si buttano.
  g.setAttribute('position', new THREE.BufferAttribute(b.positions.copy(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(toNormalBytes(b.normals), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(toColorBytes(b.colors), 3, true));
  g.setAttribute('facade', new THREE.BufferAttribute(b.facade.copy(), 4));
  g.setAttribute('info', new THREE.BufferAttribute(toInfoBytes(b.info), 4));
  g.computeBoundingSphere();
  return g;
}

export interface BuildingLayer {
  group: THREE.Group;
  /**
   * Accende i riquadri entro `range` metri dal punto guardato (x est, y nord) e costruisce quelli che
   * mancano, dal più vicino, finché restano `budgetMs` millesimi di secondo. Fanno ombra solo i
   * riquadri entro `shadows` metri: da lontano le ombre non si vedono e costano. Oltre `range ×
   * release` i riquadri si liberano dalla memoria e, se si torna, si ricostruiscono. Le distanze si
   * misurano dal rettangolo che contiene davvero gli edifici del riquadro.
   */
  update(x: number, y: number, range: number, budgetMs: number, shadows?: number, release?: number): void;
  /** Triangoli caricati e riquadri entro il raggio ancora da costruire. */
  stats(): { triangles: number; pending: number };
  dispose(): void;
}

export function createBuildings(groups: readonly TileGroup[], builder: (g: TileGroup) => TileBuilder, s: FacadeStyle): BuildingLayer {
  const material = buildingMaterial(s);
  const group = new THREE.Group();
  group.name = 'edifici';
  const slots = groups.map((g) => ({ g, mesh: null as THREE.Mesh | null, built: false, work: null as TileBuilder | null, d: Infinity, triangles: 0 }));
  let triangles = 0;
  let lastRange = 0;
  /** Costruisce un pezzo del riquadro; quando è finito, ne fa l'oggetto. Vero se è finito. */
  const advance = (slot: (typeof slots)[number], deadline: number): boolean => {
    slot.work ??= builder(slot.g);
    if (!slot.work.step(deadline, () => performance.now())) return false;
    const t = slot.work.result();
    slot.work = null;
    slot.built = true;
    const b = t.buffers;
    if (b.positions.length === 0) return true;
    const g = tileGeometry(b);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `edifici-${t.key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Prima del terreno (0): dove un edificio lo copre, la profondità scarta il terreno senza colorarlo.
    mesh.renderOrder = -0.5;
    group.add(mesh);
    slot.mesh = mesh;
    slot.triangles = b.positions.length / 9;
    triangles += slot.triangles;
    return true;
  };
  const release = (slot: (typeof slots)[number]) => {
    slot.work = null;
    slot.built = false;
    if (!slot.mesh) return;
    group.remove(slot.mesh);
    slot.mesh.geometry.dispose();
    slot.mesh = null;
    triangles -= slot.triangles;
    slot.triangles = 0;
  };
  return {
    group,
    update: (x, y, range, budgetMs, shadows = Infinity, releaseAt = Infinity) => {
      const start = performance.now();
      lastRange = range;
      const missing: (typeof slots)[number][] = [];
      for (const slot of slots) {
        slot.d = boundsDistance(slot.g.bounds, x, y);
        if (slot.d > range * releaseAt) {
          if (slot.built || slot.work) release(slot);
          continue;
        }
        if (slot.mesh) {
          slot.mesh.visible = slot.d < range;
          slot.mesh.castShadow = slot.d < shadows;
        } else if (!slot.built && slot.d < range) missing.push(slot);
      }
      if (budgetMs <= 0) return;
      missing.sort((a, b) => a.d - b.d);
      for (const m of missing) {
        if (performance.now() - start > budgetMs) break;
        if (!advance(m, start + budgetMs)) break;
      }
    },
    stats: () => ({ triangles, pending: slots.filter((x) => !x.built && x.d < lastRange).length }),
    dispose: () => {
      for (const slot of slots) slot.mesh?.geometry.dispose();
      material.dispose();
    },
  };
}

export { FACADE, PART };
