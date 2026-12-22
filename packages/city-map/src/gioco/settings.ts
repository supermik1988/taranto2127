/**
 * Le misure della vista del nuovo gioco (C4b). Sono regolazioni della grafica, non regole del
 * gioco: vengono dalla prova di stile approvata da Michele (D43, `lavoro/prototipi/stile-realistico`),
 * come per la vista attuale in `iso/vista.ts`.
 */

/** Maglia del terreno: 30 m nella zona giocabile (più un margine), 60 m nella zona delle mappe, 150 m fuori. */
export const MESH_STEPS = [30, 60, 150] as const;
/** Margine attorno alla zona giocabile in cui la maglia resta a 30 m. */
export const MESH_MARGIN = 300;
/** Il mare nei dati è a quota zero: il fondale scende a questa quota, sotto l'acqua piatta. */
export const SEABED = -6;

/** Telecamera: distanza dal punto guardato, in metri. */
export const DISTANCE_MIN = 45;
export const DISTANCE_MAX = 4200;
/** Inclinazione dalla verticale, in radianti: quasi a picco (0,12) fino a quasi radente (1,32). */
export const TILT_MIN = 0.12;
export const TILT_MAX = 1.32;
/** Il punto guardato resta nella zona giocabile più 1,5 km, e comunque 300 m dentro i dati. */
export const BEYOND_PLAY_AREA = 1500;
export const INSIDE_DATA = 300;
/** La telecamera resta almeno così sopra il terreno, in metri. */
export const ABOVE_GROUND = 6;
/** Smorzamento dei gesti: rapidità esponenziale (1/s); vale 0,12 per immagine a 60 immagini al secondo. */
export const DAMPING_RATE = 7.67;
/** Tastiera: spostamento in frazioni della distanza al secondo; rotazione, inclinazione e avvicinamento al secondo. */
export const KEYS = { move: 0.9, rotate: 1.6, tilt: 0.96, zoom: 1.5, fast: 2.5 } as const;
/** Punto di partenza: il Ponte Girevole (C4a, `simboli.json`), visto da sud-est. */
export const START = { x: 2489, y: -2409, distance: 1400, tilt: 0.95, azimuth: 2.4 } as const;

/** Foschia esponenziale: densità per metro. */
export const FOG_DENSITY = 1 / 11000;
/** Cielo e sole: colori sRGB e direzione del sole (da sud-ovest, pomeriggio; x est, y in alto, z sud). */
export const SKY = { horizon: '#e2eef3', zenith: '#3f93e6', sun: [-0.55, 0.62, 0.55] as const };
export const LIGHT = { sun: '#ffeccc', sunIntensity: 2.6, sky: '#d8ecff', ground: '#7f8c55', skyIntensity: 0.7, exposure: 1.05, environment: 1 } as const;
/**
 * Luce del cielo sulla terra. La terra usa un materiale leggero (solo luce diffusa) per restare
 * fluida sui PC delle scuole; questo riempimento rende la luce azzurra che il materiale pieno
 * prendeva dal cielo, tarato sulle schermate della prova approvata.
 */
export const GROUND_FILL = { color: '#7cafe9', intensity: 0.9 } as const;
/**
 * Riempimento su edifici e strade: neutro e caldo, così i muri in ombra tengono la loro tinta
 * pastello invece di diventare grigio-azzurri.
 */
export const BUILDING_FILL = { color: '#fff1df', intensity: 0.42 } as const;

/** Colori sRGB del suolo per classe della carta delle colture (C4a, `colture.json`). */
export const GROUND_COLORS = {
  meadow: '#94bf55',
  arable: ['#d9c46a', '#b7c95a', '#cdb86c'],
  olives: '#9bbd57',
  greenhouses: '#e9eef0',
  bare: '#cfa56e',
  woods: '#6fae45',
  built: '#bdb9b1',
  inlandWater: '#62b3e0',
} as const;
/** Mare: azzurro chiaro sotto riva, poi blu; la fascia bassa è stretta, circa 25 m. */
export const SEA_COLORS = { shore: '#86d8e8', shallow: '#4fb3dc', deep: '#3a8fcf', foam: '#eef2f2' } as const;
/** Il mare passa dal basso al largo in questi metri dalla riva. */
export const SEA_DEPTH_METERS = 90;
/** Fuori dalla zona giocabile il paesaggio è un po' più spento. */
export const OUTSIDE_PLAY = { gray: 0.15, dim: 0.94 } as const;

/** Mappe del mare: lato della cella vicino e lontano, e distanza massima registrata, in metri. */
export const SEA_CELL = 8;
export const SEA_CELL_FAR = 40;
export const SEA_DISTANCE_MAX = 254;

/** Linea tratteggiata: frazione piena del tratto, periodo in larghezze, quota sul suolo, larghezza per metro di distanza. */
export const BORDER = { filled: 0.58, period: 7, lift: 0.8, widthPerMeter: 0.0045, widthMin: 1.5, step: 20 } as const;
