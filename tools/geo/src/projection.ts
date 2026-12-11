/**
 * Le due proiezioni in gioco. L'analista lavora in metri dal centro del suo riquadro
 * (40,5075 N, 17,245 E); il gioco usa il riferimento del plastico (40,495 N, 17,206 E), così le
 * aree, i lotti e i quartieri già disegnati restano allineati. Entrambe: x verso est, y verso nord.
 */
export type Pt = [number, number];

export interface Projection {
  lat0: number;
  lon0: number;
  metersPerLon: number;
  metersPerLat: number;
}

export const ANALYST: Projection = { lat0: 40.5075, lon0: 17.245, metersPerLon: 84_638.928, metersPerLat: 110_540 };

/** Stessa formula di apps/game/scripts/geo-utili.ts: 111.320 m per grado per il coseno della latitudine. */
export const GAME: Projection = {
  lat0: 40.495,
  lon0: 17.206,
  metersPerLon: 111_320 * Math.cos((40.495 * Math.PI) / 180),
  metersPerLat: 110_540,
};

/** Quanto è più lungo un metro est-ovest dell'analista nel riferimento del gioco (circa 1,000186). */
export const SCALE_X = GAME.metersPerLon / ANALYST.metersPerLon;

export function toLatLon([x, y]: Pt, p: Projection): { lat: number; lon: number } {
  return { lat: p.lat0 + y / p.metersPerLat, lon: p.lon0 + x / p.metersPerLon };
}

export function fromLatLon(lat: number, lon: number, p: Projection): Pt {
  return [(lon - p.lon0) * p.metersPerLon, (lat - p.lat0) * p.metersPerLat];
}

export function analystToGame(pt: Pt): Pt {
  const { lat, lon } = toLatLon(pt, ANALYST);
  return fromLatLon(lat, lon, GAME);
}

/** Descrizione scritta in ogni file prodotto. */
export function projectionNote(): Record<string, unknown> {
  return {
    descrizione: 'metri dal centro del plastico, x verso est e y verso nord; stessa formula di apps/game/scripts/geo-utili.ts',
    lat0: GAME.lat0,
    lon0: GAME.lon0,
    metri_per_grado_lon: Number(GAME.metersPerLon.toFixed(3)),
    metri_per_grado_lat: GAME.metersPerLat,
    formula: 'x = (lon - lon0) * metri_per_grado_lon; y = (lat - lat0) * metri_per_grado_lat',
  };
}
