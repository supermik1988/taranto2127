/**
 * La scena della vista nuova (C4b): terreno a maglie di 30, 60 e 150 m, fondale e mare piatto a
 * quota zero, cielo, luce calda, resa dei colori che li tiene saturi, linea tratteggiata della zona
 * giocabile e telecamera libera. La usa solo `apps/citta`; il gioco attuale resta su `iso/`.
 * Skill: `threejs-scene-setup`, `threejs-materials-lighting`, `camera-systems`.
 */
import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { createBorder } from './border-mesh.js';
import { CAMERA_KEYS, cameraPosition, clampTarget, dampingFactor, keyName, keyboardStep, targetLimits, type View } from './camera.js';
import { createBuildings, type FacadeStyle } from './building-mesh.js';
import { TileBuilder, groupBuildings, zoneOf, type CityStyle, type ZoneMap } from './buildings.js';
import { dropShoreWater, paintRings } from './crops.js';
import { CITY_STYLE, type CityData } from './data.js';
import { buildRoads, type RoadStyle } from './roads.js';
import type { Pt } from './sea.js';
import { createStreets, type StreetColors } from './street-mesh.js';
import { createCars } from './car-mesh.js';
import { parkedCars, trafficLanes, type CarStyle } from './cars.js';
import { createHarbour } from './harbour-mesh.js';
import { buildHarbour, musselPoles, type HarbourStyle } from './harbour.js';
import { createTrees, type TreeLook } from './tree-mesh.js';
import { TreePlanner, type TreeStyle } from './trees.js';
import { buildWaterfront, type WaterfrontStyle } from './waterfront.js';
import { largestFreeArea, type RectLike } from '../free-area.js';
import type { Area } from '../iso/vista.js';
import type { LotLook } from '../looks.js';
import { TapTracker, flyView, frameView, groundHit } from './framing.js';
import { LotLabels, type LotLabel } from './labels.js';
import { createLots } from './lot-mesh.js';
import { buildingsOfLots, placeAreas, placeAt, type LotStyle } from './lots.js';
import { createLandmarks } from './landmark-mesh.js';
import { buildLandmarks, type LandmarkStyle } from './landmarks.js';
import { DETAILS, type Detail } from './detail.js';
import { IdlePace } from './idle.js';
import { AdaptiveQuality } from './quality.js';
import { ShadowSchedule } from './shadow-schedule.js';
import { createGround } from './ground.js';
import { gridOver, metersFromByte, seaMask, signedDistanceBytes } from './sea.js';
import {
  ABOVE_GROUND,
  DISTANCE_MAX,
  DISTANCE_MIN,
  FOG_DENSITY,
  LIGHT,
  SEA_CELL,
  SEA_CELL_FAR,
  SEA_DISTANCE_MAX,
  START,
  TILT_MAX,
  TILT_MIN,
} from './settings.js';
import { HORIZON, SUN_DIRECTION, createSky, skyEnvironment } from './sky.js';
import { TerrainMesh, type Rect } from './terrain.js';

export interface GameSceneOptions {
  canvas: HTMLCanvasElement;
  data: CityData;
  detail: Detail;
  /** Ferma onde e auto (preferenza «riduci animazioni»). */
  reducedMotion?: boolean;
  /** Il disegno si è fermato per un errore: la mappa non andrà avanti. */
  onError?: (error: unknown) => void;
  /** Dove stanno le etichette dei lotti: un elemento grande quanto la tela. Senza, niente etichette. */
  labels?: HTMLElement;
  /** Un tocco su un lotto o un quartiere; `null` se non ha preso nessun luogo. */
  onTap?: (id: string | null) => void;
  /** I riquadri della pagina che coprono la tela (comandi, schede): i voli e le etichette li evitano. */
  coveredBy?: () => readonly RectLike[];
  /** La prima inquadratura (senza, il Ponte Girevole). */
  start?: View;
}

/** L'aspetto di un lotto e il testo della sua etichetta. */
export interface LotState extends LotLabel {
  look: LotLook;
}

export interface GameSceneInfo {
  detail: Detail;
  /** La scheda video che disegna, se il browser lo dice. */
  gpu: string;
  /** A riposo la mappa disegna al massimo 30 immagini al secondo: non è lentezza. */
  resting: boolean;
  /** Quota della risoluzione piena in uso ora, da 0 a 1. */
  resolution: number;
  /** Quante volte si sono ridisegnate le ombre, e quante immagini si sono viste, dall'ultimo azzeramento. */
  shadowPasses: number;
  /** Immagini al secondo e 95° percentile dei tempi, in millisecondi, sulle ultime immagini. */
  fps: number;
  p95: number;
  triangles: number;
  calls: number;
  view: View;
  /** Quota della telecamera e di ciò che c'è sotto di lei (terreno, o acqua a zero), in metri. */
  cameraHeight: number;
  groundBelowCamera: number;
  /** Immagini registrate dall'ultimo azzeramento (al più 600). */
  frames: number;
  /** Immagini disegnate dall'ultimo `resetTimes`, comprese quelle a riposo, che non entrano nei tempi. */
  drawn: number;
  limits: Rect;
  play: Rect;
  /** Millisecondi per costruire la scena. */
  buildMs: number;
}

export interface GameSceneApi {
  info(): GameSceneInfo;
  /** Tempi delle ultime immagini, in millisecondi (al più 600). */
  times(): number[];
  resetTimes(): void;
  /** Mette subito la vista dove si chiede, nei limiti. */
  look(v: Partial<View>): void;
  /** Guarda dritto in basso un quadrato di `side` metri: per il giro di controllo, fuori dai limiti. */
  overhead(x: number, y: number, side: number): void;
  /** Aspetto ed etichette dei lotti, dallo stato del motore. */
  setLots(lots: Readonly<Record<string, LotState>>): void;
  /** Mette in evidenza un luogo, o nessuno. */
  select(id: string | null): void;
  /** Porta la vista su un luogo, al centro della parte libera dello schermo. Falso se la mappa non lo conosce. */
  focus(id: string): boolean;
  /** Accende o spegne i tasti della telecamera: spenti con una finestra aperta. */
  setKeyboard(on: boolean): void;
  /** Il luogo che un tocco prenderebbe in un punto della tela, in pixel (per le prove). */
  placeAtScreen(x: number, y: number): string | null;
  /** Dove si vede il centro di un luogo sulla tela, in pixel. */
  screenPosition(id: string): { x: number; y: number } | null;
  /** Quota del terreno disegnato, x verso est e y verso nord. */
  heightAt(x: number, y: number): number;
  /** Diagnosi delle prestazioni: nasconde gli oggetti con questi nomi e accende o spegne le ombre. */
  diagnose(hide: string[], shadows: boolean): void;
  dispose(): void;
}

const MAX_TIMES = 600;
/** Quanto dura il volo verso un luogo, in millisecondi. */
/** L'elemento sta in una finestra più lunga del suo spazio. */
const scrolls = (target: EventTarget | null): boolean => {
  const box = target instanceof Element ? target.closest('[role="dialog"]') : null;
  return box !== null && box.scrollHeight > box.clientHeight;
};
const FLY_MS = 700;
/** Ogni quanto si rileggono i riquadri che coprono la mappa: a ogni immagine costerebbe troppo. */
const COVERED_MS = 250;
/** Eventi che riportano subito la mappa al ritmo pieno. */
const WAKING = ['pointerdown', 'pointermove', 'wheel', 'touchstart'] as const;

export function createGameScene({ canvas, data, detail, reducedMotion = false, onError, labels: labelLayer, onTap, coveredBy, start: firstView = START }: GameSceneOptions): GameSceneApi {
  const started = performance.now();
  const settings = DETAILS[detail];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.antialias, powerPreference: 'high-performance' });
  const quality = new AdaptiveQuality();
  const applyResolution = () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatio) * quality.scale);
  applyResolution();
  const gpuInfo = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  const gpu = gpuInfo ? String(renderer.getContext().getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)) : '';
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  // La resa neutra tiene i colori puliti e saturi dello stile «gioco» (D43).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = LIGHT.exposure;
  renderer.shadowMap.enabled = true;
  // Le ombre si ridisegnano solo quando serve (vedi `shadow-schedule.ts`).
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = settings.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HORIZON.clone(), FOG_DENSITY);
  let environment = skyEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = LIGHT.environment;

  // Terreno e mare.
  const mesh = TerrainMesh.forArea(data.heights, data.maps, data.play);
  const nearGrid = gridOver(data.maps, SEA_CELL);
  const farGrid = gridOver(mesh.box, SEA_CELL_FAR);
  // Regole di stile della città (C4c): zone, suolo di città, edifici, strade, lungomare.
  const style = CITY_STYLE as unknown as CityStyle &
    FacadeStyle &
    StreetColors &
    TreeLook & {
      alberi: TreeStyle;
      porti: HarbourStyle;
      simboli: LandmarkStyle;
      lotti: LotStyle;
      auto: CarStyle;
      colori: { cisterne: string };
      strade: RoadStyle;
      mare: WaterfrontStyle & { lungomare: string[] };
      suolo: { costruitoCitta: string; costruitoIndustria: string; usiGrigi: string[]; usiVerdi: string[]; verde: string; acqueLontanoDalMare: number };
      costruzione: { ferma: number; inMovimento: number; liberaOltre: number };
      dettaglio: Record<
        Detail,
        { riquadriFinoA: number; stradeFinoA: number; lampioniFinoA: number; ombreFinoA: number; alberiPieni: number; alberiFinoA: number; alberiOmbre: number; alberiSemplici: boolean; paliFinoA: number; autoPiene: number; autoFinoA: number; autoInMovimento: number }
      >;
    };
  const nearBytes = signedDistanceBytes(seaMask(nearGrid, data.sea), nearGrid, SEA_DISTANCE_MAX);
  /** Metri dalla riva: positivi in mare, negativi a terra (fino a ±`SEA_DISTANCE_MAX`). */
  const shore = (x: number, y: number) => {
    const c = Math.floor((x - nearGrid.x0) / nearGrid.cell);
    const r = Math.floor((y - nearGrid.y0) / nearGrid.cell);
    if (c < 0 || r < 0 || c >= nearGrid.cols || r >= nearGrid.rows) return -SEA_DISTANCE_MAX;
    return metersFromByte(nearBytes[r * nearGrid.cols + c]!);
  };
  // La carta delle colture senza le false pozze lungo la riva.
  const crops = { codes: dropShoreWater(data.crops.codes, data.crops.grid, shore, style.suolo.acqueLontanoDalMare), grid: data.crops.grid };
  const usesOf = (names: string[]) => names.flatMap((k) => data.areas.uses[k] ?? []);
  const zones: ZoneMap = { quarters: data.areas.quarters, places: data.areas.places, industrial: data.areas.uses['aree_industriali'] ?? [] };
  const urbanUses = new Uint8Array(data.crops.codes.length);
  paintRings(urbanUses, data.crops.grid, usesOf(style.suolo.usiGrigi), 1);
  paintRings(urbanUses, data.crops.grid, usesOf(style.suolo.usiVerdi), 2);
  const ground = createGround({
    urban: { uses: urbanUses, built: style.suolo.costruitoCitta, grey: style.suolo.costruitoIndustria, green: style.suolo.verde },
    mesh,
    play: data.play,
    crops,
    seaNear: { grid: nearGrid, bytes: nearBytes },
    seaFar: { grid: farGrid, bytes: signedDistanceBytes(seaMask(farGrid, data.sea), farGrid, SEA_DISTANCE_MAX) },
    grain: settings.groundGrain,
    anisotropy: settings.anisotropy,
  });
  const heightAt = (x: number, y: number) => mesh.heightAt(x, y);
  /** Quota di ciò che si vede: il terreno, o l'acqua a zero sopra il fondale. */
  const surfaceAt = (x: number, y: number) => Math.max(0, heightAt(x, y));
  const border = createBorder(data.play, heightAt);
  const sky = createSky();
  // Edifici, strade, banchine e palme.
  const isUrban = (p: Pt) => zoneOf(p, zones, style) !== 'campagna';
  const buildInput = { zones, style, heightAt: surfaceAt, tankColor: style.colori.cisterne };
  // Luoghi simbolo (C4e): rifatti a parte; i loro edifici non si disegnano tra quelli normali.
  /** Quota dell'asfalto sopra il suolo per classe di strada, come in `roads.ts`. */
  const roadHeight = (c: number) => style.strade.sopraIlSuolo + (5 - c) * style.strade.salitaPerClasse;
  /** Quota delle auto: sull'asfalto, a metà del cordolo. */
  const roadLift = (c: number) => roadHeight(c) + style.strade.cordolo / 2;
  const symbols = buildLandmarks({
    landmarks: data.landmarks,
    buildings: data.buildings,
    style: style.simboli,
    heightAt: surfaceAt,
    roadWidths: style.strade.larghezze,
    roadLift: roadHeight,
    quay: style.mare.banchina,
    sea: data.sea.flat(),
  });
  const landmarks = createLandmarks(symbols.buffers);
  // Lotti (T2a): i loro edifici si disegnano a parte, perché cambiano con lo stato del gioco.
  const places = placeAreas(data.lots, data.areas.quarters);
  const lotBuildings = buildingsOfLots(data.buildings, places, symbols.replaced);
  const apart = new Set([...symbols.replaced, ...[...lotBuildings.values()].flat().map((b) => b.id)]);
  const lots = createLots(places, lotBuildings, (g) => new TileBuilder(g, buildInput), style, surfaceAt);
  const labels = labelLayer === undefined ? null : new LotLabels(labelLayer, (id) => {
    const p = places.find((a) => a.id === id);
    return p === undefined ? null : [...p.center, surfaceAt(...p.center)];
  });
  const buildings = createBuildings(groupBuildings(data.buildings, style.riquadro, apart), (g) => new TileBuilder(g, buildInput), style);
  const streets = createStreets(
    buildRoads({ roads: data.roads, rails: data.rails, style: style.strade, heightAt: surfaceAt, urban: (x, y) => isUrban([x, y]), tile: style.riquadro }),
    buildWaterfront({
      rings: data.sea.flat(),
      style: style.mare,
      heightAt: surfaceAt,
      urban: isUrban,
      promenade: (p) => style.mare.lungomare.includes(zoneOf(p, zones, style)),
    }),
    style,
    surfaceAt,
  );
  // Alberi (C4d): uliveti, boschi, parchi, viali e cortili, costruiti a passi come gli edifici.
  const trees = createTrees(
    new TreePlanner({
      crops,
      parks: usesOf(['parchi']),
      roads: data.roads,
      buildings: data.buildings,
      style: style.alberi,
      roadStyle: style.strade,
      urban: (x, y) => isUrban([x, y]),
      tile: style.alberi.riquadro,
    }),
    style,
    surfaceAt,
    style.dettaglio[detail].alberiSemplici,
  );
  // Porti (C4d): pontili con le barche, frangiflutti e pali delle cozze nel Mar Piccolo.
  const harbour = createHarbour(buildHarbour(data.coast, style.porti, shore), musselPoles(style.porti.cozze, shore), style.porti);
  const ranges = style.dettaglio[detail];
  // Auto (C4d): parcheggiate ai bordi delle vie di quartiere, in movimento sulle vie maggiori.
  const cars = createCars(
    parkedCars(data.roads, style.auto, style.strade, (x, y) => isUrban([x, y])),
    trafficLanes(data.roads, style.auto, style.strade),
    style.auto,
    ranges.autoInMovimento,
    (x, y, c) => surfaceAt(x, y) + roadLift(c),
  );
  const carRanges = { finoA: ranges.autoFinoA, piene: ranges.autoPiene, lontane: style.auto.lontane, inMovimento: ranges.autoInMovimento };
  const treeRanges = { pieni: ranges.alberiPieni, finoA: ranges.alberiFinoA, ombre: ranges.alberiOmbre };
  // All'avvio, tutti i riquadri vicini al punto di partenza; poi pochi millesimi per immagine.
  buildings.update(firstView.x, firstView.y, Math.min(ranges.riquadriFinoA, START.distance * 1.5), Infinity);
  scene.add(ground.group, border.mesh, sky, buildings.group, streets.group, trees.group, harbour.group, cars.group, landmarks.group, lots.group);
  // Suolo, edifici e strade non si muovono: le loro matrici restano quelle di partenza (identità)
  // e three.js non le ricalcola a ogni immagine.
  for (const still of [ground.group, border.mesh, buildings.group, streets.group]) {
    still.updateMatrixWorld(true);
    still.matrixWorldAutoUpdate = false;
  }

  // Luce: sole caldo del pomeriggio con le ombre, cielo azzurro sopra e terra verde sotto.
  const sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(settings.shadowMap, settings.shadowMap);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.8;
  scene.add(sun, sun.target, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyIntensity));

  // Telecamera libera: trascinare sposta, rotellina avvicina verso il puntatore, tasto destro ruota
  // e inclina; un dito sposta, due dita avvicinano e ruotano.
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 40_000);
  const controls = new MapControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = DISTANCE_MIN;
  controls.maxDistance = DISTANCE_MAX;
  controls.minPolarAngle = TILT_MIN;
  controls.maxPolarAngle = TILT_MAX;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.6;
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  const limits = targetLimits(data.play, data.maps);
  let free = false;

  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const readView = (): View => {
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    return { x: controls.target.x, y: -controls.target.z, distance: spherical.radius, tilt: spherical.phi, azimuth: spherical.theta };
  };
  const writeView = (v: View) => {
    const h = surfaceAt(v.x, v.y);
    controls.target.set(v.x, h, -v.y);
    camera.position.set(...cameraPosition(v, h));
  };
  /** Punto guardato nei limiti e sul terreno; telecamera sopra il terreno. */
  const constrain = () => {
    if (free) return;
    const t = controls.target;
    const [x, y] = clampTarget(t.x, -t.z, limits);
    const shift = new THREE.Vector3(x - t.x, surfaceAt(x, y) - t.y, -y - t.z);
    if (shift.lengthSq() > 1e-6) {
      t.add(shift);
      camera.position.add(shift);
    }
    const floor = surfaceAt(camera.position.x, -camera.position.z) + ABOVE_GROUND;
    if (camera.position.y < floor) camera.position.y = floor;
  };
  writeView({ ...firstView });
  controls.update();
  const endFree = () => {
    if (!free) return;
    free = false;
    controls.minPolarAngle = TILT_MIN;
    controls.maxDistance = DISTANCE_MAX;
  };
  /** Volo verso un luogo: chiesto da `focus`, comincia all'immagine dopo, quando i comandi sono al loro posto. */
  let wanted: string | null = null;
  let flight: { from: View; to: View; at: number } | null = null;
  const land = () => {
    wanted = null;
    flight = null;
  };
  const onStart = () => {
    endFree();
    land();
  };
  controls.addEventListener('start', onStart);

  // Tastiera (PC): W A S D o frecce, Q E, R F, + e −, Maiuscolo per andare più veloci.
  const keys = new Set<string>();
  /** Per + e −: il nome registrato alla pressione, da togliere al rilascio dello stesso tasto. */
  const named = new Map<string, string>();
  const typing = (e: KeyboardEvent) => {
    const t = e.target;
    return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
  };
  let keyboard = true;
  const onKeyDown = (e: KeyboardEvent) => {
    if (!keyboard || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const name = keyName(e.code, e.key);
    if (name.startsWith('Arrow') && scrolls(e.target)) return; // le frecce scorrono la scheda
    if (CAMERA_KEYS.has(name)) {
      onStart();
      e.preventDefault(); // le frecce non fanno scorrere la pagina
    }
    named.set(e.code, name);
    keys.add(name);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(named.get(e.code) ?? e.code);
    keys.delete(e.code);
    named.delete(e.code);
  };
  const onBlur = () => {
    keys.clear();
    named.clear();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // Tocco: distinto dal trascinare e dai gesti a due dita (`TapTracker`).
  const taps = new TapTracker();
  const raycaster = new THREE.Raycaster();
  /** Il luogo in un punto della tela: prima le etichette, poi le forme dei lotti, poi il suolo. */
  let covered: Area[] = [];
  let coveredAt = -Infinity;
  const placeAtScreen = (x: number, y: number): string | null => {
    const label = labels?.at(x, y) ?? null;
    if (label !== null) return label;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera);
    const { origin: o, direction: d } = raycaster.ray;
    const ground = groundHit([o.x, -o.z, o.y], [d.x, -d.z, d.y], surfaceAt);
    const shape = lots.hit(raycaster);
    // Una collina davanti copre il lotto: vale ciò che sta più vicino.
    if (shape !== null && (ground === null || shape.distance <= Math.hypot(ground[0] - o.x, ground[1] + o.z, surfaceAt(...ground) - o.y) + 1)) return shape.id;
    return ground === null ? null : placeAt(ground, places);
  };
  const onDown = (e: PointerEvent) => taps.down(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.button === 0);
  const onMove = (e: PointerEvent) => taps.move(e.pointerId, e.clientX, e.clientY);
  const onUp = (e: PointerEvent) => {
    if (!taps.up(e.pointerId, e.clientX, e.clientY, e.timeStamp)) return;
    const r = canvas.getBoundingClientRect();
    onTap?.(placeAtScreen(e.clientX - r.left, e.clientY - r.top));
  };
  const onCancel = (e: PointerEvent) => taps.cancel(e.pointerId);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  // Misura della tela: segue l'elemento, anche quando il telefono si gira.
  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const times: number[] = [];
  let last = performance.now();
  const start = last;
  const shadowCamera = sun.shadow.camera;
  const snapped = new THREE.Vector3();
  const lastCamera = new THREE.Vector3();
  const schedule = new ShadowSchedule();
  let shadowPasses = 0;
  // Quando il browser riattiva la grafica, three ricarica geometrie e colori; il cielo riflesso e
  // le ombre erano solo nella memoria della scheda e si rifanno qui.
  const onRestored = () => {
    environment.dispose();
    environment = skyEnvironment(renderer);
    scene.environment = environment.texture;
    schedule.invalidate();
  };
  canvas.addEventListener('webglcontextrestored', onRestored);
  // Assi della mappa delle ombre, perpendicolari alla luce: l'aggancio ai texel si fa lungo questi.
  const lightRight = new THREE.Vector3(0, 1, 0).cross(SUN_DIRECTION).normalize();
  const lightUp = SUN_DIRECTION.clone().cross(lightRight).normalize();
  /** Nell'immagine prima si costruivano riquadri: il suo tempo non dice quanto è veloce la scheda. */
  let building = true;
  /** L'immagine prima era a riposo: anche il tempo di questa lo ha deciso il riposo. */
  let rested = false;
  /** Immagini disegnate da `resetTimes`, comprese quelle a riposo. */
  let drawn = 0;
  const pace = new IdlePace();
  const wake = () => pace.busy(performance.now());
  for (const type of WAKING) canvas.addEventListener(type, wake, { passive: true });
  const draw = () => {
    const now = performance.now();
    if (keys.size > 0 || wanted !== null || flight !== null) pace.busy(now);
    const resting = pace.resting(now);
    if (!pace.shouldDraw(now)) return;
    drawn += 1;
    // A riposo il ritmo lo decidiamo noi: quei tempi non dicono quanto è veloce la scheda, e non
    // entrano né nelle misure né nella scelta della risoluzione.
    if (!resting && !rested) {
      times.push(now - last);
      if (times.length > MAX_TIMES) times.shift();
      if (quality.add(now - last, building)) applyResolution();
    }
    rested = resting;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (keys.size > 0 && [...keys].some((k) => CAMERA_KEYS.has(k))) writeView(keyboardStep(readView(), keys, dt, limits));
    if (wanted !== null) {
      const place = places.find((p) => p.id === wanted)!;
      wanted = null;
      const from = readView();
      const to = frameView(place, from, coveredBy === undefined ? null : largestFreeArea(canvas.getBoundingClientRect(), coveredBy()), canvas.clientWidth, canvas.clientHeight, (camera.fov * Math.PI) / 180);
      [to.x, to.y] = clampTarget(to.x, to.y, limits);
      flight = { from, to, at: reducedMotion ? -Infinity : now };
    }
    if (flight !== null) {
      const t = (now - flight.at) / FLY_MS;
      writeView(flyView(flight.from, flight.to, t));
      if (t >= 1) flight = null;
    }
    controls.dampingFactor = dampingFactor(dt);
    controls.update();
    constrain();
    const seconds = reducedMotion ? 0 : (now - start) / 1000;
    ground.setTime(seconds);
    const distance = camera.position.distanceTo(controls.target);
    camera.near = Math.min(20, Math.max(0.5, distance * 0.01));
    camera.updateProjectionMatrix();
    // Ombre: riquadro della luce attorno al punto guardato, grande quanto la vista, a passi interi
    // di texel per non far tremolare le ombre mentre ci si sposta.
    // Si ridisegna più avanti, dopo aver deciso che cosa fa ombra.
    const half = Math.min(3200, Math.max(140, distance * 1.1));
    const t = controls.target;
    sky.position.copy(camera.position);
    border.update(distance);
    const moving = camera.position.distanceToSquared(lastCamera) > 0.01;
    lastCamera.copy(camera.position);
    if (moving) pace.busy(now);
    // Le ombre degli edifici solo con la telecamera vicina: da lontano non si vedono e costano.
    const shadowRange = distance < ranges.ombreFinoA ? ranges.ombreFinoA : 0;
    const work = style.costruzione;
    buildings.update(t.x, -t.z, ranges.riquadriFinoA, moving ? work.inMovimento : work.ferma, shadowRange, work.liberaOltre);
    streets.update(t.x, -t.z, ranges.stradeFinoA, ranges.lampioniFinoA);
    landmarks.update(shadowRange > 0);
    lots.update(t.x, -t.z, distance, ranges.riquadriFinoA, shadowRange);
    ground.setShadows(shadowRange > 0);
    // Gli alberi solo con il tempo che gli edifici lasciano: prima le case.
    const treeBudget = moving || buildings.stats().pending > 0 ? 0 : work.ferma;
    const camX = camera.position.x;
    const camY = -camera.position.z;
    const camHeight = camera.position.y - surfaceAt(camX, camY);
    trees.update(camX, camY, camHeight, treeRanges, treeBudget, work.liberaOltre);
    harbour.update(camX, camY, camHeight, ranges.paliFinoA);
    cars.update(camX, camY, camHeight, seconds, carRanges);
    const built = buildings.stats();
    const grown = trees.stats();
    // In movimento non si costruisce, anche se qualcosa aspetta: quei tempi dicono il vero.
    building = !moving && (built.pending > 0 || grown.pending > 0);
    if (building) pace.busy(now);
    const r = t.dot(lightRight);
    const u = t.dot(lightUp);
    const content = `${built.triangles}:${grown.built}:${lots.version()}`;
    if (sun.castShadow && schedule.request({ right: r, up: u, half, content, moving, far: shadowRange === 0, now })) {
      const s = schedule.half;
      Object.assign(shadowCamera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: 9000 });
      shadowCamera.updateProjectionMatrix();
      const texel = (2 * s) / settings.shadowMap;
      snapped
        .copy(t)
        .addScaledVector(lightRight, Math.round(r / texel) * texel - r)
        .addScaledVector(lightUp, Math.round(u / texel) * texel - u);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(SUN_DIRECTION, 4000);
      renderer.shadowMap.needsUpdate = true;
      shadowPasses += 1;
    }
    renderer.render(scene, camera);
    if (labels !== null && coveredBy !== undefined && now - coveredAt >= COVERED_MS) {
      const at = canvas.getBoundingClientRect();
      covered = coveredBy().map((r) => ({ left: r.left - at.left, top: r.top - at.top, right: r.right - at.left, bottom: r.bottom - at.top }));
      coveredAt = now;
    }
    labels?.update(camera, canvas.clientWidth, canvas.clientHeight, covered);
  };
  // Un errore nel ciclo fermerebbe la mappa senza dire niente: si ferma, ma lo si dice.
  const frame = () => {
    try {
      draw();
    } catch (error) {
      renderer.setAnimationLoop(null);
      console.error(error);
      onError?.(error);
    }
  };
  renderer.setAnimationLoop(frame);
  const buildMs = Math.round(performance.now() - started);

  return {
    info: () => {
      const sorted = [...times].sort((a, b) => a - b);
      const mean = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
      return {
        detail,
        gpu,
        resting: pace.resting(performance.now()),
        resolution: quality.scale,
        shadowPasses,
        fps: mean > 0 ? 1000 / mean : 0,
        p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
        view: readView(),
        cameraHeight: camera.position.y,
        groundBelowCamera: surfaceAt(camera.position.x, -camera.position.z),
        frames: times.length,
        drawn,
        limits,
        play: data.play,
        buildMs,
        buildingTiles: buildings.stats(),
        treeTiles: trees.stats(),
      };
    },
    times: () => [...times],
    resetTimes: () => {
      times.length = 0;
      shadowPasses = 0;
      drawn = 0;
    },
    look: (v) => {
      wake();
      onStart();
      const merged = { ...readView(), ...v };
      const [x, y] = clampTarget(merged.x, merged.y, limits);
      const distance = Math.min(DISTANCE_MAX, Math.max(DISTANCE_MIN, merged.distance));
      const tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, merged.tilt));
      writeView({ ...merged, x, y, distance, tilt });
      controls.update();
    },
    overhead: (x, y, side) => {
      wake();
      land();
      free = true;
      controls.minPolarAngle = 0;
      controls.maxDistance = 20_000;
      const distance = side / 2 / Math.tan((camera.fov / 2) * (Math.PI / 180)) / Math.min(1, camera.aspect);
      const h = surfaceAt(x, y);
      controls.target.set(x, h, -y);
      camera.position.set(x, h + distance, -y + 0.01);
      controls.update();
    },
    setLots: (state) => {
      if (lots.setLooks(Object.fromEntries(Object.entries(state).map(([id, l]) => [id, l.look])))) wake();
      labels?.set(state);
    },
    select: (id) => {
      wake();
      lots.select(id);
      labels?.select(id);
    },
    focus: (id) => {
      if (!places.some((p) => p.id === id)) return false;
      wake();
      onStart();
      wanted = id;
      return true;
    },
    setKeyboard: (on) => {
      keyboard = on;
      if (!on) onBlur();
    },
    placeAtScreen,
    screenPosition: (id) => {
      const p = places.find((a) => a.id === id);
      if (p === undefined) return null;
      camera.updateMatrixWorld();
      const v = new THREE.Vector3(p.center[0], surfaceAt(...p.center), -p.center[1]).project(camera);
      return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight };
    },
    heightAt,
    diagnose: (hide, shadows) => {
      scene.traverse((o) => {
        if (o.name !== '') o.visible = !hide.includes(o.name);
      });
      sun.castShadow = shadows;
      renderer.shadowMap.enabled = shadows;
      schedule.invalidate();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
      });
    },
    dispose: () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const type of WAKING) canvas.removeEventListener(type, wake);
      controls.removeEventListener('start', onStart);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      labels?.dispose();
      lots.dispose();
      controls.dispose();
      ground.dispose();
      buildings.dispose();
      streets.dispose();
      trees.dispose();
      harbour.dispose();
      cars.dispose();
      landmarks.dispose();
      border.dispose();
      sky.geometry.dispose();
      (sky.material as THREE.Material).dispose();
      environment.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
