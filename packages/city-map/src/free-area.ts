import type { Area } from './iso/vista.js';

/** Le misure di un rettangolo della pagina, come le dà getBoundingClientRect. */
export type RectLike = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>;

/**
 * La parte più grande della tela che nessun comando copre: ogni comando toglie una fascia dal lato
 * dove costa di meno. Serve alla città nuova: una capsula nell'angolo alto toglie una striscia in
 * alto, non tutta la colonna sotto di lei.
 */
export function largestFreeArea(canvas: RectLike, controls: readonly RectLike[]): Area {
  const free = { left: 0, top: 0, right: canvas.width, bottom: canvas.height };
  const boxes = controls
    .map((r) => ({ left: r.left - canvas.left, top: r.top - canvas.top, right: r.right - canvas.left, bottom: r.bottom - canvas.top }))
    .filter((r) => r.right > r.left && r.bottom > r.top)
    // Prima i comandi grandi: decidono la forma, i piccoli si adattano.
    .sort((a, b) => (b.right - b.left) * (b.bottom - b.top) - (a.right - a.left) * (a.bottom - a.top));
  const size = (a: Area) => Math.max(0, a.right - a.left) * Math.max(0, a.bottom - a.top);
  for (const r of boxes) {
    if (r.left >= free.right || r.right <= free.left || r.top >= free.bottom || r.bottom <= free.top) continue;
    const cuts: Area[] = [
      { ...free, left: r.right },
      { ...free, right: r.left },
      { ...free, top: r.bottom },
      { ...free, bottom: r.top },
    ];
    Object.assign(free, cuts.reduce((best, c) => (size(c) > size(best) ? c : best)));
  }
  return free;
}

/**
 * Area della tela libera dai comandi (T12e): le barre larghe almeno metà della tela tolgono
 * spazio in alto o in basso, le altre (colonne, pulsanti, finestra di fianco) a sinistra o a
 * destra, secondo da che parte stanno. Pixel della tela, dalla sinistra e dall'alto.
 */
export function freeAreaFrom(tela: RectLike, comandi: RectLike[]): Area {
  let left = 0;
  let top = 0;
  let right = tela.width;
  let bottom = tela.height;
  for (const r of comandi) {
    const x0 = Math.max(r.left, tela.left) - tela.left;
    const x1 = Math.min(r.right, tela.right) - tela.left;
    const y0 = Math.max(r.top, tela.top) - tela.top;
    const y1 = Math.min(r.bottom, tela.bottom) - tela.top;
    if (x1 <= x0 || y1 <= y0) continue; // non copre la tela
    if (x1 - x0 >= tela.width * 0.5) {
      if ((y0 + y1) / 2 < tela.height / 2) top = Math.max(top, y1);
      else bottom = Math.min(bottom, y0);
    } else if ((x0 + x1) / 2 < tela.width / 2) left = Math.max(left, x1);
    else right = Math.min(right, x0);
  }
  return { left, top, right, bottom };
}
