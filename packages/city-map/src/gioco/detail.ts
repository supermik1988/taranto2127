/**
 * Livello di dettaglio della vista nuova: «PC» al massimo, «telefono» più leggero (D44: prima il
 * PC, poi il telefono in orizzontale). Si sceglie dal tipo di puntatore; si può forzare.
 */
export type Detail = 'pc' | 'telefono';

export interface DetailSettings {
  /** Tetto del rapporto tra pixel veri e pixel CSS. */
  pixelRatio: number;
  /** Lato della mappa delle ombre del sole. */
  shadowMap: number;
  /** Grana del suolo da vicino (rumore nello shader). */
  groundGrain: boolean;
  /** Bordo morbido delle ombre: costa caro sui PC delle scuole, per ora spento su entrambi. */
  softShadows: boolean;
  /** Antialiasing della tela. */
  antialias: boolean;
  /** Filtro anisotropo dei colori del suolo. */
  anisotropy: number;
}

export const DETAILS: Record<Detail, DetailSettings> = {
  pc: { pixelRatio: 1.5, shadowMap: 2048, groundGrain: true, softShadows: false, antialias: true, anisotropy: 4 },
  telefono: { pixelRatio: 1.25, shadowMap: 1024, groundGrain: false, softShadows: false, antialias: false, anisotropy: 2 },
};

/** Il livello per questo dispositivo: `telefono` con un puntatore grossolano (dita), altrimenti `pc`. */
export function chooseDetail(coarsePointer: boolean, forced: string | null): Detail {
  if (forced === 'pc' || forced === 'telefono') return forced;
  return coarsePointer ? 'telefono' : 'pc';
}
