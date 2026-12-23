/**
 * I dati della città intera (C4a, `packages/content/geo/citta/`), letti nel browser. Le PNG
 * arrivano come file a parte; i JSON piccoli entrano nel codice della mappa.
 */
import coast from '../../../content/geo/citta/costa.json';
import crops from '../../../content/geo/citta/colture.json';
import lots from '../../../content/geo/citta/lotti.json';
import sea from '../../../content/geo/citta/mare.json';
import landmarks from '../../../content/geo/citta/simboli.json';
import terrain from '../../../content/geo/citta/terreno.json';
import zone from '../../../content/geo/citta/zona.json';
import cityStyle from '../../../content/geo/stile-citta.json';
import type { BuildingData, Place } from './buildings.js';
import type { HarbourData } from './harbour.js';
import type { LandmarkData } from './landmarks.js';
import type { LotData } from './lots.js';
import type { RailData, RoadData } from './roads.js';
import type { Polygon, Pt } from './sea.js';
import { HeightGrid, decimetersFromRgba, type CellGrid, type Rect } from './terrain.js';

const TERRAIN_PNG = new URL('../../../content/geo/citta/terreno.png', import.meta.url).href;
const CROPS_PNG = new URL('../../../content/geo/citta/colture.png', import.meta.url).href;
const BUILDINGS_JSON = new URL('../../../content/geo/citta/edifici.json', import.meta.url).href;
const ROADS_JSON = new URL('../../../content/geo/citta/strade.json', import.meta.url).href;
const AREAS_JSON = new URL('../../../content/geo/citta/aree.json', import.meta.url).href;

/** Le regole di stile della città (C4c, `stile-citta.json`). */
export const CITY_STYLE = cityStyle;

export interface CityData {
  /** Zona delle mappe e zona giocabile (D43). */
  maps: Rect;
  play: Rect;
  heights: HeightGrid;
  /** Codici della carta delle colture, riga 0 a nord. */
  crops: { codes: Uint8Array; grid: CellGrid };
  sea: Polygon[];
  buildings: BuildingData[];
  roads: RoadData[];
  rails: RailData[];
  /** Pontili e frangiflutti (C4a, `costa.json`). */
  coast: HarbourData;
  /** Quartieri del plastico, centri abitati e usi del suolo (C4c, `aree.json`). */
  areas: { quarters: Record<string, Pt[]>; places: Place[]; uses: Record<string, Pt[][]> };
  /** Luoghi simbolo (C4a, `simboli.json`). */
  landmarks: LandmarkData[];
  /** Contorni dei lotti e dei quartieri che si toccano (T2a, `lotti.json`). */
  lots: LotData;
}

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Non riesco a scaricare ${url}: ${response.status}`);
  return (await response.json()) as T;
}

interface GridMeta {
  x0: number;
  y0: number;
  passoX: number;
  passoY: number;
  colonne: number;
  righe: number;
}

const cellGrid = (m: GridMeta): CellGrid => ({ x0: m.x0, y0: m.y0, stepX: m.passoX, stepY: m.passoY, cols: m.colonne, rows: m.righe });

/** I pixel RGBA di una PNG, senza correzioni di colore: i valori sono numeri, non colori. */
async function pixels(url: string, width: number, height: number): Promise<Uint8ClampedArray> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Non riesco a scaricare ${url}: ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (bitmap.width !== width || bitmap.height !== height) throw new Error(`${url}: misura diversa dai dati`);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('Il browser non dà una tela 2D');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, width, height).data;
}

export async function loadCityData(): Promise<CityData> {
  const terrainGrid = cellGrid(terrain);
  const cropGrid = cellGrid(crops);
  const [terrainRgba, cropRgba, buildings, roads, areas] = await Promise.all([
    pixels(TERRAIN_PNG, terrainGrid.cols, terrainGrid.rows),
    pixels(CROPS_PNG, cropGrid.cols, cropGrid.rows),
    json<{ edifici: BuildingData[] }>(BUILDINGS_JSON),
    json<{ strade: RoadData[]; ferrovie: RailData[] }>(ROADS_JSON),
    json<{ quartieri: Record<string, Pt[]>; luoghi: Place[]; usi: Record<string, Pt[][]> }>(AREAS_JSON),
  ]);
  const codes = new Uint8Array(cropGrid.cols * cropGrid.rows);
  for (let k = 0; k < codes.length; k++) codes[k] = cropRgba[4 * k]!;
  return {
    maps: zone.mappe,
    play: zone.giocabile,
    heights: new HeightGrid(terrainGrid, decimetersFromRgba(terrainRgba)),
    crops: { codes, grid: cropGrid },
    sea: sea.mare as Polygon[],
    buildings: buildings.edifici,
    roads: roads.strade,
    rails: roads.ferrovie,
    coast: coast as unknown as HarbourData,
    areas: { quarters: areas.quartieri, places: areas.luoghi, uses: areas.usi },
    landmarks: landmarks.simboli as LandmarkData[],
    lots: lots as unknown as LotData,
  };
}
