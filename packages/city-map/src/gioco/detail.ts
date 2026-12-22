/**
 * Livello di dettaglio della vista nuova: «PC» al massimo, «leggero» per i computer con la grafica
 * integrata, come quelli delle scuole (D45, D48), «telefono» per chi gioca con le dita (D44). Si
 * sceglie dal puntatore e dalla scheda video; si può forzare. Sopra il livello, la risoluzione si
 * adatta da sola (`quality.ts`). Le distanze di ogni livello sono in `stile-citta.json`.
 */
export type Detail = 'pc' | 'leggero' | 'telefono';

export interface DetailSettings {
  /** Tetto del rapporto tra pixel veri e pixel CSS. */
  pixelRatio: number;
  /** Lato della mappa delle ombre del sole. */
  shadowMap: number;
  /** Grana del suolo da vicino (rumore nello shader). */
  groundGrain: boolean;
  /** Bordo morbido delle ombre: costa caro, per ora spento su tutti. */
  softShadows: boolean;
  /** Antialiasing della tela. */
  antialias: boolean;
  /** Filtro anisotropo dei colori del suolo. */
  anisotropy: number;
}

export const DETAILS: Record<Detail, DetailSettings> = {
  pc: { pixelRatio: 1.5, shadowMap: 2048, groundGrain: true, softShadows: false, antialias: true, anisotropy: 4 },
  leggero: { pixelRatio: 1, shadowMap: 1024, groundGrain: false, softShadows: false, antialias: true, anisotropy: 2 },
  telefono: { pixelRatio: 1.25, shadowMap: 1024, groundGrain: false, softShadows: false, antialias: false, anisotropy: 2 },
};

const isDetail = (x: string | null): x is Detail => x !== null && Object.hasOwn(DETAILS, x);

/** Grafica integrata nel processore, o disegnata dal processore stesso (di Intel, le Arc A e B sono schede vere). */
const WEAK_GPU =
  /intel(?!.*\barc(\(tm\))? [ab]\d{3})|iris|\buhd\b|swiftshader|llvmpipe|basic render|radeon(\(tm\))? (graphics|vega|\d{3}m\b|r\d graphics)|vega \d+ graphics/i;

/** Il livello per questo dispositivo. `gpu` è il nome della scheda, vuoto se il browser non lo dice. */
export function chooseDetail(coarsePointer: boolean, forced: string | null, gpu = ''): Detail {
  if (isDetail(forced)) return forced;
  if (coarsePointer) return 'telefono';
  return WEAK_GPU.test(gpu) ? 'leggero' : 'pc';
}

/** Il nome della scheda video che disegnerà, chiesto a una tela di prova. Vuoto se non si può sapere. */
export function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}
