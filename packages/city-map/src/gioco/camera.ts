/**
 * La telecamera libera, come numeri: punto guardato, distanza, inclinazione e azimut. La usa
 * `scene.ts` insieme ai comandi di three.js (trascinare, rotellina, tasto destro, dita).
 * Skill `camera-systems`: si limita il punto guardato, non la vista; lo smorzamento non dipende
 * dalle immagini al secondo.
 */
import { BEYOND_PLAY_AREA, DAMPING_RATE, DISTANCE_MAX, DISTANCE_MIN, INSIDE_DATA, KEYS, TILT_MAX, TILT_MIN } from './settings.js';
import type { Rect } from './terrain.js';

/**
 * Lo stato della vista. x verso est e y verso nord, in metri. `tilt` è l'angolo dalla verticale;
 * `azimuth` è quello di three.js: 0 con la telecamera a sud del punto, che guarda verso nord.
 */
export interface View {
  x: number;
  y: number;
  distance: number;
  tilt: number;
  azimuth: number;
}

/** Dove può stare il punto guardato: la zona giocabile più 1,5 km, e comunque 300 m dentro le mappe. */
export function targetLimits(play: Rect, maps: Rect): Rect {
  return {
    minX: Math.max(play.minX - BEYOND_PLAY_AREA, maps.minX + INSIDE_DATA),
    maxX: Math.min(play.maxX + BEYOND_PLAY_AREA, maps.maxX - INSIDE_DATA),
    minY: Math.max(play.minY - BEYOND_PLAY_AREA, maps.minY + INSIDE_DATA),
    maxY: Math.min(play.maxY + BEYOND_PLAY_AREA, maps.maxY - INSIDE_DATA),
  };
}

export function clampTarget(x: number, y: number, r: Rect): [number, number] {
  return [Math.min(r.maxX, Math.max(r.minX, x)), Math.min(r.maxY, Math.max(r.minY, y))];
}

export const clampDistance = (d: number): number => Math.min(DISTANCE_MAX, Math.max(DISTANCE_MIN, d));
export const clampTilt = (t: number): number => Math.min(TILT_MAX, Math.max(TILT_MIN, t));

/** Avanti e destra sul suolo, per chi guarda dalla telecamera (x est, y nord). */
export function groundAxes(azimuth: number): { forward: [number, number]; right: [number, number] } {
  return { forward: [-Math.sin(azimuth), Math.cos(azimuth)], right: [Math.cos(azimuth), Math.sin(azimuth)] };
}

/** Posizione della telecamera in coordinate three.js (x, in alto, −y), sopra il punto guardato a quota `h`. */
export function cameraPosition(v: View, h: number): [number, number, number] {
  const s = Math.sin(v.tilt);
  return [v.x + v.distance * s * Math.sin(v.azimuth), h + v.distance * Math.cos(v.tilt), -v.y + v.distance * s * Math.cos(v.azimuth)];
}

/** Frazione di avvicinamento a ogni immagine: uguale a ogni ritmo di immagini. */
export const dampingFactor = (dt: number): number => 1 - Math.exp(-DAMPING_RATE * dt);

/**
 * + e − si riconoscono dal carattere, non dalla posizione: sulla tastiera italiana stanno su tasti
 * diversi da quella inglese. Chi ascolta la tastiera li registra con questi due nomi.
 */
export const ZOOM_IN = 'ZoomIn';
export const ZOOM_OUT = 'ZoomOut';
/** Il nome con cui registrare un tasto premuto: il carattere per + e −, altrimenti KeyboardEvent.code. */
export function keyName(code: string, key: string): string {
  if (key === '+') return ZOOM_IN;
  if (key === '-') return ZOOM_OUT;
  return code;
}

/** I tasti che muovono la telecamera (codici di KeyboardEvent.code, più + e −). */
export const CAMERA_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', ZOOM_IN, ZOOM_OUT,
]);

/**
 * Un passo di tastiera lungo `dt` secondi: W A S D o frecce spostano, Q E ruotano, R F inclinano,
 * + e − avvicinano; con Maiuscolo si va più veloci. Il punto guardato resta nei limiti.
 */
export function keyboardStep(v: View, keys: ReadonlySet<string>, dt: number, limits: Rect): View {
  const has = (...codes: string[]) => codes.some((c) => keys.has(c));
  const fast = has('ShiftLeft', 'ShiftRight') ? KEYS.fast : 1;
  const { forward, right } = groundAxes(v.azimuth);
  let dx = 0;
  let dy = 0;
  if (has('KeyW', 'ArrowUp')) [dx, dy] = [dx + forward[0], dy + forward[1]];
  if (has('KeyS', 'ArrowDown')) [dx, dy] = [dx - forward[0], dy - forward[1]];
  if (has('KeyD', 'ArrowRight')) [dx, dy] = [dx + right[0], dy + right[1]];
  if (has('KeyA', 'ArrowLeft')) [dx, dy] = [dx - right[0], dy - right[1]];
  const len = Math.hypot(dx, dy);
  const move = len > 0 ? (v.distance * KEYS.move * fast * dt) / len : 0;
  const [x, y] = clampTarget(v.x + dx * move, v.y + dy * move, limits);
  const turn = KEYS.rotate * fast * dt;
  let azimuth = v.azimuth;
  if (has('KeyQ')) azimuth += turn;
  if (has('KeyE')) azimuth -= turn;
  let tilt = v.tilt;
  if (has('KeyR')) tilt -= KEYS.tilt * fast * dt;
  if (has('KeyF')) tilt += KEYS.tilt * fast * dt;
  let distance = v.distance;
  if (has('Equal', 'NumpadAdd', ZOOM_IN)) distance *= 1 - Math.min(0.9, dt * KEYS.zoom);
  if (has('Minus', 'NumpadSubtract', ZOOM_OUT)) distance *= 1 + dt * KEYS.zoom;
  return { x, y, azimuth, tilt: clampTilt(tilt), distance: clampDistance(distance) };
}
