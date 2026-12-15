/**
 * Gli edifici in three.js: un oggetto per riquadro di 1 km, un solo materiale leggero. Finestre,
 * cornici, balconi a nastro, persiane, negozi con le tende, coppi e lamiere li disegna lo shader
 * dalle coordinate della facciata: niente triangoli in più. Da lontano le facciate diventano pulite.
 */
import * as THREE from 'three';
import { FACADE, PART, type TileBuilder, type TileGroup } from './buildings.js';
import { GLSL_COMMON, linear } from './glsl.js';
import { BUILDING_FILL } from './settings.js';

/** Colori e misure delle facciate, da `stile-citta.json`. */
export interface FacadeStyle {
  colori: { vetri: string; cornici: string; persiane: string[]; tende: string[]; zoccolo: number };
  facciate: { finestraOgni: number; finestraLarga: number; finestraAlta: number[]; ottocentoAlta: number[]; nastroAlto: number; sfumaDa: number; sfumaA: number };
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
float part = vInfo.x, fstyle = vInfo.y, seed = vInfo.z, shops = vInfo.w;
float dist = length(vViewPosition);
float detail = 1.0 - smoothstep(${f(k.sfumaDa)}, ${f(k.sfumaA)}, dist);
if (part < 0.5) {
  float u = vFacade.x, v = vFacade.y, top = vFacade.z, fh = vFacade.w;
  col *= mix(1.0, ${f(c.zoccolo)}, step(v, 0.9));
  if (fstyle > 2.5) {
    // Capannone: lamiera ondulata.
    col *= 1.0 - 0.08 * detail * step(0.5, fract(u / 0.9));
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
      vec3 awning = ${choose(awnings, 'fract(seed * 7.0 + floor(u / 7.2) * 0.37)')};
      float tent = step(abs(cu - 0.5), 0.42) * step(0.7, fv) * step(fv, 0.86);
      col = mix(col, mix(awning, vec3(1.0), step(0.5, fract(u * 1.4)) * 0.6), tent * detail);
    }
  }
} else if (part < 1.5) {
  // Tetto piano: guaina chiara con le macchie dell'uso.
  col *= 0.94 + 0.1 * noise(vec2(vWorldB.x, vWorldB.z) * 0.35);
} else if (part < 2.5) {
  col = mix(col, ${linear(c.cornici)}, 0.35);
} else if (part < 3.5) {
  // Coppi: file orizzontali lungo la falda.
  col *= 0.88 + 0.14 * step(0.5, fract(vWorldB.y * 4.0)) * detail + 0.04 * noise(vWorldB.xz * 0.8);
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

export interface BuildingLayer {
  group: THREE.Group;
  /**
   * Accende i riquadri entro `range` metri dal punto guardato (x est, y nord) e costruisce quelli che
   * mancano, dal più vicino, finché restano `budgetMs` millesimi di secondo. Fanno ombra solo i
   * riquadri entro `shadows` metri: da lontano le ombre non si vedono e costano.
   */
  update(x: number, y: number, range: number, budgetMs: number, shadows?: number): void;
  /** Triangoli costruiti finora e riquadri ancora da costruire. */
  stats(): { triangles: number; pending: number };
  dispose(): void;
}

export function createBuildings(groups: readonly TileGroup[], builder: (g: TileGroup) => TileBuilder, s: FacadeStyle): BuildingLayer {
  const material = buildingMaterial(s);
  const group = new THREE.Group();
  group.name = 'edifici';
  const slots = groups.map((g) => ({ g, mesh: null as THREE.Mesh | null, built: false, work: null as TileBuilder | null }));
  let triangles = 0;
  /** Costruisce un pezzo del riquadro; quando è finito, ne fa l'oggetto. Vero se è finito. */
  const advance = (slot: (typeof slots)[number], deadline: number): boolean => {
    slot.work ??= builder(slot.g);
    if (!slot.work.step(deadline, () => performance.now())) return false;
    const t = slot.work.result();
    slot.work = null;
    slot.built = true;
    const b = t.buffers;
    if (b.positions.length === 0) return true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions.view(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals.view(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.colors.view(), 3));
    g.setAttribute('facade', new THREE.BufferAttribute(b.facade.view(), 4));
    g.setAttribute('info', new THREE.BufferAttribute(b.info.view(), 4));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `edifici-${t.key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    slot.mesh = mesh;
    triangles += b.positions.length / 9;
    return true;
  };
  return {
    group,
    update: (x, y, range, budgetMs, shadows = Infinity) => {
      const start = performance.now();
      const missing: { slot: (typeof slots)[number]; d: number }[] = [];
      for (const slot of slots) {
        const d = Math.hypot(slot.g.x - x, slot.g.y - y);
        if (slot.mesh) {
          slot.mesh.visible = d < range;
          slot.mesh.castShadow = d < shadows;
        }
        else if (!slot.built && d < range) missing.push({ slot, d });
      }
      if (budgetMs <= 0) return;
      missing.sort((a, b) => a.d - b.d);
      for (const m of missing) {
        if (performance.now() - start > budgetMs) break;
        if (!advance(m.slot, start + budgetMs)) break;
      }
    },
    stats: () => ({ triangles, pending: slots.filter((x) => !x.built).length }),
    dispose: () => {
      for (const slot of slots) slot.mesh?.geometry.dispose();
      material.dispose();
    },
  };
}

export { FACADE, PART };
