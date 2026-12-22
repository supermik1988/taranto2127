/**
 * Un indice delle strade a celle (C4d): dice in fretta se un punto sta sull'asfalto di un'altra via.
 * I dati hanno vie che passano dritte negli incroci senza spezzarsi: alberi dei viali e auto
 * parcheggiate lo usano per non finire in mezzo all'incrocio.
 */
import type { RoadData } from './roads.js';

/** Lato delle celle dell'indice, in metri. */
const CELL = 50;

export class RoadIndex {
  private readonly cells = new Map<string, number[]>();
  /** Per ogni tratto: via, ax, ay, bx, by, mezza larghezza. */
  private readonly segs: number[] = [];

  /** `reach` è il margine più largo che si chiederà a `onOtherRoad`. */
  constructor(roads: readonly RoadData[], widths: readonly number[], reach: number) {
    roads.forEach((road, ri) => {
      const half = (widths[road.c] ?? 0) / 2;
      const r = half + reach;
      for (let i = 1; i < road.l.length; i++) {
        const a = road.l[i - 1]!;
        const b = road.l[i]!;
        const id = this.segs.length / 6;
        this.segs.push(ri, a[0], a[1], b[0], b[1], half);
        for (let cx = Math.floor((Math.min(a[0], b[0]) - r) / CELL); cx <= Math.floor((Math.max(a[0], b[0]) + r) / CELL); cx++) {
          for (let cy = Math.floor((Math.min(a[1], b[1]) - r) / CELL); cy <= Math.floor((Math.max(a[1], b[1]) + r) / CELL); cy++) {
            const key = `${cx}:${cy}`;
            const list = this.cells.get(key);
            if (list) list.push(id);
            else this.cells.set(key, [id]);
          }
        }
      }
    });
  }

  /** Il punto sta entro mezza larghezza più `pad` metri da una via diversa da `except`. */
  onOtherRoad(x: number, y: number, except: number, pad: number): boolean {
    const list = this.cells.get(`${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`);
    if (!list) return false;
    const s = this.segs;
    for (const id of list) {
      const o = id * 6;
      if (s[o] === except) continue;
      const [ax, ay, bx, by, half] = [s[o + 1]!, s[o + 2]!, s[o + 3]!, s[o + 4]!, s[o + 5]!];
      const dx = bx - ax;
      const dy = by - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const ex = ax + dx * t - x;
      const ey = ay + dy * t - y;
      const r = half + pad;
      if (ex * ex + ey * ey < r * r) return true;
    }
    return false;
  }
}
