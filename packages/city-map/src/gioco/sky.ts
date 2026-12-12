/** Cielo a gradiente con l'alone del sole; lo stesso colore all'orizzonte fa da foschia. */
import * as THREE from 'three';
import { SKY } from './settings.js';

export const HORIZON = new THREE.Color(SKY.horizon);
export const SUN_DIRECTION = new THREE.Vector3(...SKY.sun).normalize();

function skyMaterial(glow: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      horizon: { value: new THREE.Color(SKY.horizon) },
      zenith: { value: new THREE.Color(SKY.zenith) },
      sun: { value: SUN_DIRECTION },
      glow: { value: glow },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 horizon; uniform vec3 zenith; uniform vec3 sun; uniform float glow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(horizon, zenith, pow(h, 0.55));
        c = mix(c, horizon * 0.85, smoothstep(0.0, -0.2, d.y));
        float s = max(dot(d, sun), 0.0);
        c += vec3(1.0, 0.9, 0.7) * (pow(s, 8.0) * 0.25 + pow(s, 600.0) * 6.0) * glow;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** La volta del cielo: segue la telecamera, sempre dietro a tutto. */
export function createSky(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMaterial(1));
  m.frustumCulled = false;
  m.renderOrder = -1;
  m.name = 'cielo';
  return m;
}

/**
 * Mappa dell'ambiente (riflessi del mare, luce diffusa) dallo stesso cielo, con un suolo scuro sotto.
 * Si libera con il bersaglio che la contiene.
 */
export function skyEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(0.3));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: '#5a5446' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -5;
  scene.add(dome, ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0, 0.1, 500);
  pmrem.dispose();
  for (const m of [dome, ground]) {
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  return target;
}
