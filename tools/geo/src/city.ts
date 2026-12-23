/**
 * C4a: dai dati dell'analista (ramo ricerca/dati-citta, cartella ricerca/dati/mappa) ai file della
 * città del nuovo gioco in packages/content/geo/citta/. Tutto nel riferimento del plastico.
 * Stessi dati in ingresso danno gli stessi file: niente caso, niente date, ordine fisso.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { areaCentroid, inside, orient, piecesInside, roundLine, roundRing, signedArea, vertexMean, type Rect } from './geometry.js';
import { decodePng, encodePng } from './png.js';
import { SCALE_X, analystToGame, fromLatLon, GAME, projectionNote, type Pt } from './projection.js';
import { bareEarth, fillRings, type BareEarthOptions, type Grid, keepRealWater } from './raster.js';

/** Zona delle mappe: tutta Taranto, da Paolo VI a Lama e San Vito (come nella prova di stile). */
export const MAP_AREA: Rect = { minX: -7240, minY: -10600, maxX: 9600, maxY: 5484 };
/** Zona giocabile (D43): fino a Tre Carrare, Montegranaro e la Concattedrale. */
export const PLAY_AREA: Rect = { minX: -4290, minY: -4700, maxX: 6300, maxY: 2535 };

const BARE_EARTH: BareEarthOptions = { openingCells: 9, maxAboveSurface: 0.5, landFloor: 0.3, edgeStart: 300, edgeWidth: 2500 };
/** Sagome più piccole di così (m²) sono baracche e tettoie: restano fuori. */
const MIN_BUILDING_AREA = 25;
const MIN_HOLE_AREA = 4;
const MIN_SEA_AREA = 100;

const ODBL = 'Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/';
const OSM = '© OpenStreetMap contributors';
const COPERNICUS_DEM =
  'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved';
const SENTINEL = 'Contains modified Copernicus Sentinel data 2026';

/** Le classi di strada del plastico (1-4) più le vie di servizio (5). */
const ROAD_CLASS: Record<string, number> = {
  motorway: 1, motorway_link: 1, trunk: 1, trunk_link: 1, primary: 1, primary_link: 1,
  secondary: 2, secondary_link: 2,
  tertiary: 3, tertiary_link: 3,
  residential: 4, unclassified: 4, living_street: 4, pedestrian: 4,
  service: 5,
};

const HEIGHT_METHOD: Record<string, string> = { osm_altezza: 'o', osm_piani: 'p', censimento_2011: 'c', tipo: 't' };

interface Landmark {
  chiave: string;
  nome: string;
  /** Edificio di OpenStreetMap che lo rappresenta. */
  osm?: number;
  /** Altrimenti una posizione pubblica dichiarata come stima. */
  lat?: number;
  lon?: number;
  fonte?: string;
}

const LANDMARKS: Landmark[] = [
  { chiave: 'castello', nome: 'Castello Aragonese', osm: 5724531 },
  { chiave: 'duomo', nome: 'Cattedrale di San Cataldo', osm: 383705165 },
  { chiave: 'governo', nome: 'Palazzo del Governo', osm: 5724435 },
  { chiave: 'concattedrale', nome: 'Concattedrale Gran Madre di Dio', osm: 397709744 },
  {
    chiave: 'marinai',
    nome: 'Monumento ai Marinai',
    lat: 40.47188,
    lon: 17.23564,
    fonte: 'Posizione stimata dall\'architetto sulla mappa di OpenStreetMap (© OpenStreetMap contributors), circa ±20 m: il monumento non è tra gli oggetti estratti dall\'analista',
  },
];
/** Usi del suolo che servono allo stile degli edifici e del suolo (C4c), e la superficie minima in m². */
const LAND_USES = ['aree_industriali', 'aree_militari', 'aree_ferroviarie', 'aree_commerciali', 'aree_residenziali', 'parchi', 'cimiteri', 'sport', 'parcheggi', 'spiagge'];
const MIN_LAND_USE_AREA = 400;
/** Il plastico del gioco attuale: se ne copiano i quartieri. */
const PLASTICO = fileURLToPath(new URL('../../../packages/content/geo/plastico.json', import.meta.url));
/** I centri abitati si tengono anche poco fuori dalla zona delle mappe: decidono lo stile vicino al bordo. */
const PLACE_MARGIN = 3000;
const GROW = (r: typeof MAP_AREA, d: number) => ({ minX: r.minX - d, minY: r.minY - d, maxX: r.maxX + d, maxY: r.maxY + d });

/** Il Ponte Girevole: il tratto di strada su ponte più vicino a questo punto. */
const SWING_BRIDGE_NEAR: Pt = [2489, -2409];

// ---------- Lettura ----------

interface AnalystObject {
  id?: number;
  nome?: string;
  x?: number;
  y?: number;
  tipo?: string;
  classe?: string;
  forma?: string;
  pianta?: Pt[][];
  punti?: Pt[];
  ponte?: boolean;
  galleria?: boolean;
  raccordo?: boolean;
}

interface AnalystGrid {
  colonne: number;
  righe: number;
  passo_m: number;
  primo_centro: { x: number; y: number };
}

function readJson<T>(dir: string, name: string): T {
  return JSON.parse(readFileSync(join(dir, name), 'utf8')) as T;
}

function objects(dir: string, name: string): AnalystObject[] {
  return readJson<{ oggetti: AnalystObject[] }>(dir, name).oggetti;
}

const toGame = (ring: Pt[]): Pt[] => ring.map(analystToGame);

function header(fonte: string, licenza: string): Record<string, unknown> {
  return { fonte, licenza, proiezione: projectionNote() };
}

function gridNote(g: AnalystGrid, x0: number, y0: number, cols: number, rows: number): Record<string, number> {
  const [gx, gy] = analystToGame([x0, y0]);
  return {
    x0: round3(gx),
    y0: round3(gy),
    passoX: round6(g.passo_m * SCALE_X),
    passoY: g.passo_m,
    colonne: cols,
    righe: rows,
  };
}

const round3 = (v: number): number => Math.round(v * 1000) / 1000;
const round6 = (v: number): number => Math.round(v * 1e6) / 1e6;

// ---------- Costruzione ----------

export interface CityFiles {
  json: Record<string, unknown>;
  png: Record<string, Buffer>;
  summary: Record<string, number>;
}

export function buildCity(dir: string): CityFiles {
  const json: Record<string, unknown> = {};
  const png: Record<string, Buffer> = {};
  const summary: Record<string, number> = {};

  json['zona.json'] = {
    ...header('Decisione D43 di Michele (11 dicembre 2026): zona giocabile e zona delle mappe', 'come i contenuti (CC BY-SA 4.0)'),
    mappe: MAP_AREA,
    giocabile: PLAY_AREA,
  };

  // Mare: costa di OpenStreetMap ricostruita dall'analista, Mar Grande e Mar Piccolo compresi.
  const seaPolys = objects(dir, 'osm/acque.json')
    .filter((o) => o.tipo === 'mare' && o.forma === 'area' && o.pianta)
    .map((o) => o.pianta!);
  const sea = seaPolys
    .filter((p) => Math.abs(signedArea(p[0]!)) >= MIN_SEA_AREA)
    .map((p) => p.map((ring, k) => orient(roundRing(toGame(ring)), k === 0)))
    // Se il contorno arrotondato non regge, si scarta tutto il poligono: i buchi non diventano contorno.
    .filter((p) => p[0]!.length >= 3)
    .map((p) => p.filter((ring) => ring.length >= 3));
  json['mare.json'] = {
    ...header(`${OSM}; mare ricostruito dalla linea di costa dall'analista (osm/acque.json)`, ODBL),
    formato: 'mare: poligoni; ogni poligono è un elenco di anelli [[x, y], ...], prima il contorno (antiorario) e poi i buchi (orari); metri interi',
    mare: sea,
  };
  summary['poligoni di mare'] = sea.length;

  // Terreno nudo dal Copernicus DEM, con il mare a zero.
  const dem = readJson<{ griglia: AnalystGrid }>(dir, 'rilievo/rilievo.json').griglia;
  const demImg = decodePng(readFileSync(join(dir, 'rilievo/rilievo.png')));
  if (demImg.width !== dem.colonne || demImg.height !== dem.righe) throw new Error('Rilievo: dimensioni diverse dai metadati');
  if (demImg.channels !== 1 || demImg.depth !== 16) throw new Error('Rilievo: atteso un PNG grigio a 16 bit');
  const demGrid: Grid = { cols: dem.colonne, rows: dem.righe, x0: dem.primo_centro.x, y0: dem.primo_centro.y, step: dem.passo_m };
  const seaMask = fillRings(demGrid, seaPolys.flat());
  const land = seaMask.map((v) => 1 - v);
  const surface = Float64Array.from(demImg.samples, (v) => v / 10 - 50);
  const bare = bareEarth(surface, land, demGrid, BARE_EARTH);
  const rgb = new Uint8Array(bare.length * 3);
  let maxBare = 0;
  bare.forEach((v, i) => {
    const dm = Math.round(v * 10);
    rgb[3 * i] = dm >> 8;
    rgb[3 * i + 1] = dm & 255;
    maxBare = Math.max(maxBare, v);
  });
  png['terreno.png'] = encodePng(dem.colonne, dem.righe, 3, rgb);
  json['terreno.json'] = {
    ...header(`Copernicus DEM GLO-30 (via l'analista, rilievo/), ${COPERNICUS_DEM}`, 'Licence for Copernicus DEM instance COP-DEM-GLO-30-F, Full, Free & Open'),
    avvertenza: 'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30',
    stima: true,
    metodo:
      'terreno nudo stimato dal modello della superficie: apertura (minimo poi massimo) su 9×9 celle (270 m) senza contare il mare, due medie 3×3, poi al massimo 0,5 m sopra la superficie; terra almeno a 0,3 m, mare a 0; negli ultimi 2,8 km verso il bordo del riquadro il rilievo scende dolcemente a 0,3 m; copre tutto il riquadro dell\'analista (circa 31 × 30 km), più largo della zona delle mappe, per i rilievi all\'orizzonte',
    lettura: 'PNG RGB a 8 bit: decimetri = rosso·256 + verde (il blu non si usa); riga 0 a nord; il centro della cella (r, c) è x = x0 + passoX·c, y = y0 − passoY·r',
    ...gridNote(dem, dem.primo_centro.x, dem.primo_centro.y, dem.colonne, dem.righe),
  };
  summary['quota massima (m)'] = Math.round(maxBare);

  // Carta delle colture, ritagliata sulla zona delle mappe.
  const crops = readJson<{ griglia: AnalystGrid; lettura: { legenda: Record<string, string> } }>(dir, 'colture/colture.json');
  const cg = crops.griglia;
  const cropImg = decodePng(readFileSync(join(dir, 'colture/colture.png')));
  if (cropImg.width !== cg.colonne || cropImg.height !== cg.righe) throw new Error('Colture: dimensioni diverse dai metadati');
  if (cropImg.channels !== 1 || cropImg.depth !== 8) throw new Error('Colture: atteso un PNG grigio a 8 bit');
  const [gx0, gy0] = analystToGame([cg.primo_centro.x, cg.primo_centro.y]);
  const c0 = Math.max(0, Math.floor((MAP_AREA.minX - gx0) / (cg.passo_m * SCALE_X)));
  const c1 = Math.min(cg.colonne, Math.ceil((MAP_AREA.maxX - gx0) / (cg.passo_m * SCALE_X)) + 1);
  const r0 = Math.max(0, Math.floor((gy0 - MAP_AREA.maxY) / cg.passo_m));
  const r1 = Math.min(cg.righe, Math.ceil((gy0 - MAP_AREA.minY) / cg.passo_m) + 1);
  const cut = new Uint8Array((c1 - c0) * (r1 - r0));
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) cut[(r - r0) * (c1 - c0) + (c - c0)] = cropImg.samples[r * cg.colonne + c]!;
  }
  const code = (name: string): number => {
    const found = Object.entries(crops.lettura.legenda).find(([, v]) => v === name);
    if (!found) throw new Error(`Colture: manca la classe ${name}`);
    return Number(found[0]);
  };
  const cutGrid: Grid = { cols: c1 - c0, rows: r1 - r0, x0: cg.primo_centro.x + c0 * cg.passo_m, y0: cg.primo_centro.y - r0 * cg.passo_m, step: cg.passo_m };
  const ponds = objects(dir, 'osm/acque.json')
    .filter((o) => o.forma === 'area' && o.pianta && !['mare', 'costa'].includes(o.tipo ?? ''))
    .map((o) => o.pianta!);
  const inland = code('acque_interne');
  const clean = keepRealWater(cut, cutGrid, ponds, inland, code('non_classificato'));
  summary['celle di acqua interna'] = clean.filter((v) => v === inland).length;
  png['colture.png'] = encodePng(c1 - c0, r1 - r0, 1, clean);
  json['colture.json'] = {
    ...header(`${SENTINEL}; carta grezza delle colture dell'analista (colture/), maschere da ${OSM}`, 'Copernicus Sentinel: uso libero con attribuzione; maschere OpenStreetMap: ODbL 1.0'),
    stima: true,
    lettura: 'PNG a 8 bit, un canale: il valore è il codice della classe; riga 0 a nord; il centro della cella (r, c) è x = x0 + passoX·c, y = y0 − passoY·r',
    acqua: 'acque interne solo dentro gli specchi d\'acqua di OpenStreetMap (osm/acque.json) o a una cella da essi: altrove la carta satellitare scambia per acqua superfici scure e bagnate',
    legenda: crops.lettura.legenda,
    ...gridNote(cg, cg.primo_centro.x + c0 * cg.passo_m, cg.primo_centro.y - r0 * cg.passo_m, c1 - c0, r1 - r0),
  };

  // Edifici con cortili, tipo e altezza.
  const heights = readJson<{ altezze: Record<string, [number, string]>; metodi: Record<string, string> }>(dir, 'osm/altezze.json');
  const buildings: { id: number; t: string; h?: number; m?: string; a: Pt[][] }[] = [];
  const footprints = new Map<number, Pt[]>();
  for (const o of objects(dir, 'osm/edifici.json')) {
    if (o.id === undefined || !o.tipo || !o.pianta?.[0]) continue;
    const outer = roundRing(toGame(o.pianta[0]));
    if (outer.length < 3 || Math.abs(signedArea(outer)) < MIN_BUILDING_AREA) continue;
    if (!inside(vertexMean(outer), MAP_AREA)) continue;
    const holes = o.pianta
      .slice(1)
      .map((ring) => roundRing(toGame(ring)))
      .filter((ring) => ring.length >= 3 && Math.abs(signedArea(ring)) >= MIN_HOLE_AREA)
      .map((ring) => orient(ring, false));
    const b: (typeof buildings)[number] = { id: o.id, t: o.tipo, a: [orient(outer, true), ...holes] };
    const h = heights.altezze[String(o.id)];
    if (h && HEIGHT_METHOD[h[1]]) {
      b.h = Math.round(h[0] * 10) / 10;
      b.m = HEIGHT_METHOD[h[1]];
    }
    buildings.push(b);
    footprints.set(o.id, outer);
  }
  buildings.sort((p, q) => p.id - q.id);
  const methods: Record<string, string> = {};
  for (const [name, code] of Object.entries(HEIGHT_METHOD)) methods[code] = heights.metodi[name] ?? name;
  json['edifici.json'] = {
    ...header(
      `${OSM} (sagome e tipi, osm/edifici.json); altezze stimate dall'analista (osm/altezze.json) con il censimento ISTAT 2011 per sezione`,
      `${ODBL}; ISTAT, Censimento 2011: CC BY 4.0`,
    ),
    formato:
      'edifici: id (OpenStreetMap), t (tipo dell\'analista), h (altezza in metri), m (metodo dell\'altezza, vedi metodi), a (anelli in metri interi: prima il contorno antiorario, poi i cortili orari)',
    stima: true,
    metodi: methods,
    edifici: buildings,
  };
  summary['edifici'] = buildings.length;
  summary['edifici con cortili'] = buildings.filter((b) => b.a.length > 1).length;

  // Strade e binari.
  const roads: { c: number; p?: 1; l: Pt[] }[] = [];
  for (const o of objects(dir, 'osm/strade.json')) {
    const c = o.classe ? ROAD_CLASS[o.classe] : undefined;
    if (c === undefined || o.galleria || !o.punti) continue;
    for (const piece of piecesInside(toGame(o.punti), MAP_AREA)) {
      const l = roundLine(piece);
      if (l.length < 2) continue;
      roads.push(o.ponte ? { c, p: 1, l } : { c, l });
    }
  }
  const rails: { s?: 1; l: Pt[] }[] = [];
  for (const o of objects(dir, 'osm/ferrovie.json')) {
    if (!o.punti) continue;
    for (const piece of piecesInside(toGame(o.punti), MAP_AREA)) {
      const l = roundLine(piece);
      if (l.length >= 2) rails.push(o.raccordo ? { s: 1, l } : { l });
    }
  }
  json['strade.json'] = {
    ...header(`${OSM} (osm/strade.json, osm/ferrovie.json)`, ODBL),
    formato:
      'strade: c (1 grandi vie, 2 secondarie, 3 di quartiere, 4 locali e pedonali, 5 di servizio), p (1 se su ponte), l (punti in metri interi); ferrovie: s (1 se raccordo o scalo), l; gallerie escluse',
    strade: roads,
    ferrovie: rails,
  };
  summary['strade'] = roads.length;
  summary['binari'] = rails.length;

  // Pontili e frangiflutti.
  const coast = { pontili: [] as Pt[][], pontiliAree: [] as Pt[][], frangiflutti: [] as Pt[][], frangifluttiAree: [] as Pt[][] };
  for (const o of objects(dir, 'osm/impianti.json')) {
    const key = o.tipo === 'pier' ? 'pontili' : o.tipo === 'breakwater' || o.tipo === 'groyne' ? 'frangiflutti' : null;
    if (!key) continue;
    if (o.forma === 'linea' && o.punti) {
      for (const piece of piecesInside(toGame(o.punti), MAP_AREA)) {
        const l = roundLine(piece);
        if (l.length >= 2) coast[key].push(l);
      }
    } else if (o.forma === 'area' && o.pianta?.[0]) {
      const ring = roundRing(toGame(o.pianta[0]));
      if (ring.length >= 3 && inside(vertexMean(ring), MAP_AREA)) coast[key === 'pontili' ? 'pontiliAree' : 'frangifluttiAree'].push(orient(ring, true));
    }
  }
  json['costa.json'] = {
    ...header(`${OSM} (osm/impianti.json)`, ODBL),
    formato: 'pontili e frangiflutti come linee (punti in metri interi); pontiliAree e frangifluttiAree come anelli antiorari',
    ...coast,
  };
  summary['pontili'] = coast.pontili.length + coast.pontiliAree.length;
  summary['frangiflutti'] = coast.frangiflutti.length + coast.frangifluttiAree.length;

  // Aree: centri abitati e usi del suolo che decidono lo stile degli edifici (C4c).
  const places: { nome: string; tipo: string; x: number; y: number }[] = [];
  for (const o of objects(dir, 'osm/luoghi.json')) {
    if (!o.nome || !o.tipo || o.x === undefined || o.y === undefined) continue;
    const [x, y] = analystToGame([o.x, o.y]);
    if (!inside([x, y], GROW(MAP_AREA, PLACE_MARGIN))) continue;
    places.push({ nome: o.nome, tipo: o.tipo, x: Math.round(x), y: Math.round(y) });
  }
  places.sort((a, b) => a.nome.localeCompare(b.nome));
  const uses: Record<string, Pt[][]> = {};
  for (const o of objects(dir, 'osm/suolo.json')) {
    if (!o.classe || !LAND_USES.includes(o.classe) || !o.pianta?.[0]) continue;
    const ring = roundRing(toGame(o.pianta[0]));
    if (ring.length < 3 || Math.abs(signedArea(ring)) < MIN_LAND_USE_AREA || !inside(vertexMean(ring), MAP_AREA)) continue;
    (uses[o.classe] ??= []).push(orient(ring, true));
  }
  // I tre quartieri disegnati nel plastico del gioco attuale: stesse coordinate, si copiano.
  const plastico = JSON.parse(readFileSync(PLASTICO, 'utf8')) as { quartieri: Record<string, Pt[]> };
  const quarters = Object.fromEntries(Object.entries(plastico.quartieri).map(([k, ring]) => [k, orient(roundRing(ring), true)]));
  json['aree.json'] = {
    ...header(`${OSM} (osm/luoghi.json, osm/suolo.json; quartieri da packages/content/geo/plastico.json)`, ODBL),
    formato:
      'quartieri: tamburi, citta-vecchia, borgo come disegnati nel plastico (anelli antiorari); luoghi: nome, tipo (city, suburb, quarter, neighbourhood, town, village, hamlet, locality, island, islet), x e y in metri interi; usi: per classe, anelli antiorari in metri interi (solo il contorno)',
    quartieri: quarters,
    luoghi: places,
    usi: Object.fromEntries(LAND_USES.filter((k) => uses[k]).map((k) => [k, uses[k]!])),
  };
  summary['luoghi'] = places.length;
  summary['aree di uso del suolo'] = Object.values(uses).reduce((n, r) => n + r.length, 0);

  // Luoghi simbolo.
  const landmarks: Record<string, unknown>[] = [];
  for (const l of LANDMARKS) {
    if (l.osm !== undefined) {
      const ring = footprints.get(l.osm);
      if (!ring) throw new Error(`Luogo simbolo senza sagoma: ${l.chiave} (${l.osm})`);
      const [x, y] = areaCentroid(ring);
      landmarks.push({ chiave: l.chiave, nome: l.nome, edificio: l.osm, x: Math.round(x), y: Math.round(y), fonte: `${OSM}: sagoma dell'edificio ${l.osm}` });
    } else if (l.lat !== undefined && l.lon !== undefined) {
      const [x, y] = fromLatLon(l.lat, l.lon, GAME);
      landmarks.push({ chiave: l.chiave, nome: l.nome, x: Math.round(x), y: Math.round(y), stima: true, fonte: l.fonte });
    }
  }
  const bridge = roads
    .filter((r) => r.p === 1)
    .map((r) => ({ r, d: Math.hypot(vertexMean(r.l)[0] - SWING_BRIDGE_NEAR[0], vertexMean(r.l)[1] - SWING_BRIDGE_NEAR[1]) }))
    .sort((p, q) => p.d - q.d)[0];
  if (!bridge || bridge.d > 100) throw new Error('Ponte Girevole non trovato tra le strade su ponte');
  const ends = [bridge.r.l[0]!, bridge.r.l[bridge.r.l.length - 1]!];
  landmarks.push({
    chiave: 'ponte_girevole',
    nome: 'Ponte Girevole',
    x: Math.round((ends[0]![0] + ends[1]![0]) / 2),
    y: Math.round((ends[0]![1] + ends[1]![1]) / 2),
    capi: ends,
    fonte: `${OSM}: il tratto di strada su ponte sul canale navigabile (osm/strade.json)`,
  });
  json['simboli.json'] = {
    ...header(`${OSM}; una posizione stimata, dichiarata nel suo campo fonte`, ODBL),
    formato: 'simboli: chiave, nome del luogo, edificio (id OpenStreetMap, se c\'è), x e y del centro in metri, fonte; capi per il ponte',
    simboli: landmarks,
  };
  summary['luoghi simbolo'] = landmarks.length;

  return { json, png, summary };
}
