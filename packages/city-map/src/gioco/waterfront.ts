/**
 * Il mare di città (C4c): dove la costa passa in città c'è una banchina di pietra chiara con il muro
 * sull'acqua; sul lungomare anche la balaustra e le palme. Qui solo numeri. Negli anelli del mare
 * (C4a, `mare.json`: contorni antiorari, buchi orari) il mare sta sempre a sinistra di chi percorre.
 */
import type { Pt } from './sea.js';

export interface WaterfrontStyle {
  /** `sondeTerra`: a quanti metri dalla riva si legge il terreno; `muroSotto`: il muro scende sotto l'acqua. */
  banchina: { larga: number; altaMinimo: number; sondeTerra: number[]; muroSotto: number };
  balaustra: { alta: number; colonnineOgni: number; dalBordo: number };
  /** `posto`: a che frazione della banchina, dal mare. */
  palme: { ogni: number; alte: number[]; posto: number };
}

export interface QuayBuffers {
  positions: number[];
  normals: number[];
  /** 0 muro, 1 piano della banchina, 2 balaustra; metri lungo la riva. */
  kind: number[];
}

export interface Waterfront {
  quay: QuayBuffers;
  palms: { x: number; y: number; h: number; tall: number }[];
}

/** I tratti di riva in città: indici consecutivi degli anelli che passano per punti urbani. */
export function urbanStretches(ring: readonly Pt[], urban: (p: Pt) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (let i = 0; i <= ring.length; i++) {
    const p = ring[i % ring.length]!;
    if (urban(p)) cur.push(p);
    else {
      if (cur.length >= 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

function quad(q: QuayBuffers, a: number[], b: number[], c: number[], d: number[], n: number[], kind: number, along: number): void {
  for (const p of [a, b, c, a, c, d]) {
    q.positions.push(p[0]!, p[1]!, p[2]!);
    q.normals.push(n[0]!, n[1]!, n[2]!);
    q.kind.push(kind, along);
  }
}

export interface WaterfrontInput {
  /** Anelli del mare (contorni e buchi). */
  rings: readonly Pt[][];
  style: WaterfrontStyle;
  heightAt: (x: number, y: number) => number;
  /** In città: qui la riva è una banchina. */
  urban: (p: Pt) => boolean;
  /** Sul lungomare: qui anche balaustra e palme. */
  promenade: (p: Pt) => boolean;
}

/**
 * Quota della banchina in un punto della riva: il terreno letto verso terra (`rx`, `ry`) a
 * `sondeTerra` metri, mai sotto `altaMinimo`. La usano le banchine e il belvedere del Palazzo del
 * Governo (C4e), che deve stare alla loro quota.
 */
export function quayLevel(b: { altaMinimo: number; sondeTerra: number[] }, heightAt: (x: number, y: number) => number, x: number, y: number, rx: number, ry: number): number {
  return Math.max(b.altaMinimo, ...b.sondeTerra.map((d) => heightAt(x + rx * d, y + ry * d)));
}

export function buildWaterfront(input: WaterfrontInput): Waterfront {
  const s = input.style;
  const quay: QuayBuffers = { positions: [], normals: [], kind: [] };
  const palms: Waterfront['palms'] = [];
  let palmCarry = 0;
  for (const ring of input.rings) {
    for (const stretch of urbanStretches(ring, input.urban)) {
      let along = 0;
      for (let i = 1; i < stretch.length; i++) {
        const [x1, y1] = stretch[i - 1]!;
        const [x2, y2] = stretch[i]!;
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len < 0.5) continue;
        // Il mare a sinistra: la terra è a destra, cioè lungo (dy, −dx).
        const rx = (y2 - y1) / len;
        const ry = -(x2 - x1) / len;
        const land = (x: number, y: number) => quayLevel(s.banchina, input.heightAt, x, y, rx, ry);
        const h1 = land(x1, y1);
        const h2 = land(x2, y2);
        const w = s.banchina.larga;
        // Muro verso il mare (normale verso il mare, cioè a sinistra: −r), da sotto l'acqua alla banchina.
        const n = [-rx, 0, ry];
        const under = -s.banchina.muroSotto;
        quad(quay, [x1, under, -y1], [x1, h1, -y1], [x2, h2, -y2], [x2, under, -y2], n, 0, along);
        // Piano della banchina, largo `w` verso terra.
        const a = [x1, h1, -y1];
        const b = [x2, h2, -y2];
        const c = [x2 + rx * w, h2, -(y2 + ry * w)];
        const d = [x1 + rx * w, h1, -(y1 + ry * w)];
        quad(quay, a, d, c, b, [0, 1, 0], 1, along);
        // Muro verso terra (normale verso terra, +r), dal bordo interno fino al terreno: dove il
        // terreno è più basso della banchina non resta una fessura.
        const g1 = Math.min(h1, input.heightAt(d[0]!, -d[2]!)) - s.banchina.muroSotto;
        const g2 = Math.min(h2, input.heightAt(c[0]!, -c[2]!)) - s.banchina.muroSotto;
        quad(quay, [c[0]!, g2, c[2]!], c, d, [d[0]!, g1, d[2]!], [rx, 0, -ry], 0, along);
        const mid: Pt = [(x1 + x2) / 2, (y1 + y2) / 2];
        if (input.promenade(mid)) {
          // Balaustra vicino al bordo, faccia verso il mare e faccia verso terra.
          const o = s.balaustra.dalBordo;
          const p1 = [x1 + rx * o, h1, -(y1 + ry * o)];
          const p2 = [x2 + rx * o, h2, -(y2 + ry * o)];
          const t1 = [p1[0]!, h1 + s.balaustra.alta, p1[2]!];
          const t2 = [p2[0]!, h2 + s.balaustra.alta, p2[2]!];
          quad(quay, p2, p1, t1, t2, n, 2, along);
          quad(quay, p1, p2, t2, t1, [rx, 0, -ry], 2, along);
          // Palme, una ogni `ogni` metri, a metà della banchina.
          let t = palmCarry;
          while (t <= len) {
            const k = t / len;
            const px = x1 + (x2 - x1) * k + rx * w * s.palme.posto;
            const py = y1 + (y2 - y1) * k + ry * w * s.palme.posto;
            const [lo, hi] = [s.palme.alte[0]!, s.palme.alte[1]!];
            palms.push({ x: px, y: py, h: h1 + (h2 - h1) * k, tall: lo + (hi - lo) * (0.5 + 0.5 * Math.sin(px * 0.37 + py * 0.11)) });
            t += s.palme.ogni;
          }
          palmCarry = t - len;
        }
        along += len;
      }
    }
  }
  return { quay, palms };
}
