/**
 * I dati della città intera (C4a, `packages/content/geo/citta/`), letti nel browser. Le PNG
 * arrivano come file a parte; i JSON piccoli entrano nel codice della mappa.
 */
import crops from '../../../content/geo/citta/colture.json';
import sea from '../../../content/geo/citta/mare.json';
import terrain from '../../../content/geo/citta/terreno.json';
import zone from '../../../content/geo/citta/zona.json';
import type { Polygon } from './sea.js';
import { HeightGrid, decimetersFromRgba, type CellGrid, type Rect } from './terrain.js';

const TERRAIN_PNG = new URL('../../../content/geo/citta/terreno.png', import.meta.url).href;
const CROPS_PNG = new URL('../../../content/geo/citta/colture.png', import.meta.url).href;

export interface CityData {
  /** Zona delle mappe e zona giocabile (D43). */
  maps: Rect;
  play: Rect;
  heights: HeightGrid;
  /** Codici della carta delle colture, riga 0 a nord. */
  crops: { codes: Uint8Array; grid: CellGrid };
  sea: Polygon[];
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
  const [terrainRgba, cropRgba] = await Promise.all([
    pixels(TERRAIN_PNG, terrainGrid.cols, terrainGrid.rows),
    pixels(CROPS_PNG, cropGrid.cols, cropGrid.rows),
  ]);
  const codes = new Uint8Array(cropGrid.cols * cropGrid.rows);
  for (let k = 0; k < codes.length; k++) codes[k] = cropRgba[4 * k]!;
  return {
    maps: zone.mappe,
    play: zone.giocabile,
    heights: new HeightGrid(terrainGrid, decimetersFromRgba(terrainRgba)),
    crops: { codes, grid: cropGrid },
    sea: sea.mare as Polygon[],
  };
}
