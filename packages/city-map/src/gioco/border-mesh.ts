/** La linea tratteggiata bianca della zona giocabile (D43), larga uguale sullo schermo. */
import * as THREE from 'three';
import { borderBuffers, borderWidth } from './border.js';
import { BORDER } from './settings.js';
import type { Rect } from './terrain.js';

export interface BorderLine {
  mesh: THREE.Mesh;
  /** Da chiamare a ogni immagine con la distanza della telecamera. */
  update(distance: number): void;
  dispose(): void;
}

/** Una linea piena larga uguale sullo schermo, con lo stesso attributo `side` del confine. */
export function lineMaterial(color: string, opacity: number): THREE.ShaderMaterial {
  const c = new THREE.Color(color);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uWidth: { value: 4 }, uColor: { value: c }, uOpacity: { value: opacity } }]),
    vertexShader: /* glsl */ `
      attribute vec3 side; uniform float uWidth;
      #include <fog_pars_vertex>
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position + vec3(side.x, 0.0, side.y) * uWidth * 0.5, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uColor, uOpacity);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function createBorder(play: Rect, height: (x: number, y: number) => number): BorderLine {
  const b = borderBuffers(play, height);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  geometry.setAttribute('side', new THREE.BufferAttribute(b.sides, 3));
  geometry.setIndex(new THREE.BufferAttribute(b.indices, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uWidth: { value: 4 } }]),
    vertexShader: /* glsl */ `
      attribute vec3 side; uniform float uWidth; varying float vU;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position + vec3(side.x, 0.0, side.y) * uWidth * 0.5;
        vU = side.z / (uWidth * ${BORDER.period.toFixed(1)});
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying float vU;
      #include <fog_pars_fragment>
      void main() {
        float t = fract(vU);
        float a = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(${(BORDER.filled - 0.02).toFixed(3)}, ${BORDER.filled.toFixed(3)}, t));
        gl_FragColor = vec4(vec3(1.0), 0.9 * a);
        #include <fog_fragment>
      }`,
  });
  // UniformsUtils.merge copia i valori: si tiene quello del materiale.
  const uWidth = material.uniforms['uWidth'] as { value: number };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.name = 'confine';
  return {
    mesh,
    update: (distance) => {
      uWidth.value = borderWidth(distance);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
