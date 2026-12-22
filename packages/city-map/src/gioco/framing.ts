/**
 * Portare un luogo al centro della parte libera dello schermo e capire che cosa si è toccato, come
 * numeri. Skill `camera-systems`: spostamenti morbidi che non dipendono dalle immagini al secondo.
 */
import type { Area } from '../iso/vista.js';
import { clampDistance, groundAxes, type View } from './camera.js';
import type { PlaceArea } from './lots.js';

/** Inclinazioni con cui si inquadra un luogo: mai così radenti che il bordo alto guardi il cielo. */
const FRAME_TILT = { min: 0.45, max: 0.95 } as const;
/** Aria attorno al luogo inquadrato. */
const FRAME_ROOM = 1.2;
/** Una parte libera più piccola di così (frazione dello schermo) non si usa: si centra e basta. */
const SMALLEST_AREA = 0.15;

/**
 * Dal punto guardato al punto del suolo (piano) che si vede in (nx, ny), coordinate dello schermo da
 * −1 a 1 con y in alto. In metri, x est e y nord. Null se lì si vede il cielo.
 */
export function groundOffset(v: Pick<View, 'distance' | 'tilt' | 'azimuth'>, nx: number, ny: number, fov: number, aspect: number): [number, number] | null {
  const t = Math.tan(fov / 2);
  const { forward, right } = groundAxes(v.azimuth);
  // Sullo schermo in alto = avanti sul suolo. Angolo del raggio dalla verticale.
  const down = Math.cos(v.tilt) - ny * t * Math.sin(v.tilt);
  if (down <= 0.05) return null;
  const length = (v.distance * Math.cos(v.tilt)) / down;
  const ahead = length * (Math.sin(v.tilt) + ny * t * Math.cos(v.tilt)) - v.distance * Math.sin(v.tilt);
  const aside = length * nx * t * aspect;
  return [forward[0] * ahead + right[0] * aside, forward[1] * ahead + right[1] * aside];
}

/** La vista che mostra tutto il luogo al centro della parte libera `free` di una tela larga `width` e alta `height`. */
export function frameView(place: Pick<PlaceArea, 'center' | 'radius' | 'view'>, now: View, free: Area | null, width: number, height: number, fov: number): View {
  if (place.view !== undefined) return place.view;
  const whole: Area = { left: 0, top: 0, right: width, bottom: height };
  const small = free === null || free.right - free.left < width * SMALLEST_AREA || free.bottom - free.top < height * SMALLEST_AREA;
  const a = small ? whole : free;
  const tilt = Math.min(FRAME_TILT.max, Math.max(FRAME_TILT.min, now.tilt));
  const t = Math.tan(fov / 2);
  const aspect = width / height;
  const across = place.radius / (t * aspect * ((a.right - a.left) / width));
  const along = (place.radius * Math.cos(tilt)) / (t * ((a.bottom - a.top) / height));
  const distance = clampDistance(Math.max(across, along) * FRAME_ROOM);
  const view = { distance, tilt, azimuth: now.azimuth };
  const o = groundOffset(view, (a.left + a.right) / width - 1, 1 - (a.top + a.bottom) / height, fov, aspect) ?? [0, 0];
  return { ...view, x: place.center[0] - o[0], y: place.center[1] - o[1] };
}

/** Il punto `t` (0…1) del volo da una vista all'altra: parte e arriva piano, gira dal lato più corto. */
export function flyView(from: View, to: View, t: number): View {
  const k = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const mix = (a: number, b: number) => a + (b - a) * k;
  const turn = Math.atan2(Math.sin(to.azimuth - from.azimuth), Math.cos(to.azimuth - from.azimuth));
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    distance: from.distance * (to.distance / from.distance) ** k,
    tilt: mix(from.tilt, to.tilt),
    azimuth: from.azimuth + turn * k,
  };
}

/** Il punto del suolo colpito da un raggio che parte da `o` verso `d` (x est, y nord, z in alto). Null se finisce in cielo. */
export function groundHit(o: readonly [number, number, number], d: readonly [number, number, number], surface: (x: number, y: number) => number, far = 20_000): [number, number] | null {
  const above = (t: number) => o[2] + d[2] * t - surface(o[0] + d[0] * t, o[1] + d[1] * t);
  let low = 0;
  let t = 0;
  while (t < far) {
    const h = above(t);
    if (h <= 0) {
      let high = t;
      for (let i = 0; i < 24; i++) {
        const mid = (low + high) / 2;
        if (above(mid) > 0) low = mid;
        else high = mid;
      }
      return [o[0] + d[0] * high, o[1] + d[1] * high];
    }
    low = t;
    // A passi grandi in alto, piccoli vicino al suolo: un rilievo sottile non si salta.
    t += Math.max(1, h * 0.5);
  }
  return null;
}

/** Fino a tanti pixel dal punto premuto e tanti millisecondi una pressione è un tocco; oltre, è trascinare. */
export const TAP = { pixels: 8, ms: 600 } as const;

/** Distingue il tocco dal trascinare e dai gesti a due dita. */
export class TapTracker {
  private readonly pointers = new Set<number>();
  private press: { id: number; x: number; y: number; at: number; far: number } | null = null;

  /** `main`: tasto sinistro, dito o penna. */
  down(id: number, x: number, y: number, now: number, main: boolean): void {
    // Un puntatore il cui rilascio non è mai arrivato non deve bloccare i tocchi seguenti.
    if (main && this.pointers.has(id)) this.pointers.delete(id);
    this.pointers.add(id);
    this.press = main && this.pointers.size === 1 ? { id, x, y, at: now, far: 0 } : null;
  }

  move(id: number, x: number, y: number): void {
    const p = this.press;
    if (p === null || p.id !== id) return;
    // La distanza più grande, non la strada: un dito che trema da fermo resta un tocco.
    p.far = Math.max(p.far, Math.hypot(x - p.x, y - p.y));
  }

  /** Vero se la pressione che finisce qui era un tocco. */
  up(id: number, x: number, y: number, now: number): boolean {
    this.move(id, x, y);
    this.pointers.delete(id);
    const p = this.press;
    this.press = null;
    return p !== null && p.id === id && p.far < TAP.pixels && now - p.at < TAP.ms;
  }

  cancel(id: number): void {
    this.pointers.delete(id);
    this.press = null;
  }
}

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Distanza dalla telecamera; infinita se il punto sta dietro o fuori. */
  depth: number;
  /** Vince sempre: è il luogo scelto. */
  first: boolean;
}

/** Quali etichette (centrate in x, y) si vedono: le più vicine, senza sovrapporsi, tutte dentro la tela e fuori dai riquadri coperti. */
export function visibleLabels(boxes: readonly LabelBox[], width: number, height: number, covered: readonly Area[] = []): boolean[] {
  const shown: LabelBox[] = [];
  const out = boxes.map(() => false);
  const order = boxes.map((_, i) => i).sort((a, b) => Number(boxes[b]!.first) - Number(boxes[a]!.first) || boxes[a]!.depth - boxes[b]!.depth);
  for (const i of order) {
    const b = boxes[i]!;
    const [w, h] = [b.width / 2, b.height / 2];
    if (!Number.isFinite(b.depth) || b.x < w || b.y < h || b.x > width - w || b.y > height - h) continue;
    if (covered.some((c) => b.x + w > c.left && b.x - w < c.right && b.y + h > c.top && b.y - h < c.bottom)) continue;
    if (shown.some((s) => Math.abs(s.x - b.x) < (s.width + b.width) / 2 && Math.abs(s.y - b.y) < (s.height + b.height) / 2)) continue;
    shown.push(b);
    out[i] = true;
  }
  return out;
}
