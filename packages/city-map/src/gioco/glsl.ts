/** Funzioni GLSL comuni agli shader della vista nuova: caso ripetibile, rumore, colori. */
import * as THREE from 'three';

export const GLSL_COMMON = /* glsl */ `
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v / 0.875; // tre ottave, riportate fra 0 e 1
}
`;

/** Un colore sRGB come vec3 lineare in GLSL. */
export function linear(hex: string): string {
  const c = new THREE.Color(hex); // three converte da sRGB a lineare
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
}
