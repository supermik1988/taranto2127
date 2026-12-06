/**
 * Il formato dei salvataggi. Una partita contiene lo stato completo, quindi si riapre
 * anche dopo un aggiornamento; un cambio di formato porta con sé una conversione, che
 * non si cancella mai. Niente React e niente accesso diretto al browser.
 */
import type { LoadedContent } from '@taranto2127/content';
import { advanceTurn, createInitialState, validateState, type GameState } from '@taranto2127/sim';
import { STORAGE_PREFIX } from './storage.js';

export const SAVE_FORMAT = 'taranto2127-citta';
export const SAVE_VERSION = 2;

export const KEYS = {
  current: `${STORAGE_PREFIX}partita`,
  previous: `${STORAGE_PREFIX}partita:prima`,
  /** Una partita rovinata, messa da parte. */
  aside: `${STORAGE_PREFIX}partita:da-parte`,
  /** Una partita più nuova del gioco: ha un posto suo, così una rovinata non la cancella. */
  asideNewer: `${STORAGE_PREFIX}partita:futura`,
} as const;

/**
 * Un tratto di partita giocato con le stesse regole: il commit del gioco e l'impronta
 * dei dati. Regole e motore di un tratto si ritrovano in quel commit: per questo la
 * storia di `main` non si riscrive mai.
 */
export interface RuleSpan {
  fromTurn: number;
  fromAction: number;
  gameVersion: string;
  dataVersion: string;
}

export interface CitySave {
  format: typeof SAVE_FORMAT;
  version: number;
  state: GameState;
  /** Millisecondi dell'anno in corso già trascorsi. */
  elapsedMs: number;
  /** L'ultima velocità diversa dalla pausa: alla riapertura si riparte da lì (versione 2). */
  speed: 1 | 2;
  spans: RuleSpan[];
  /** Reazioni dei cittadini registrate (tappa 4): per ora sempre vuoto. */
  reactions: never[];
  savedAt: string;
}

export type Decoded =
  | { kind: 'ok'; save: CitySave }
  | { kind: 'newer'; version: number }
  | { kind: 'damaged'; reason: string };

export type Loaded =
  | { kind: 'none' }
  | { kind: 'ok'; save: CitySave; from: 'current' | 'previous' }
  | { kind: 'newer'; version: number }
  | { kind: 'damaged' };

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** Le conversioni: la chiave n porta dalla versione n alla n + 1. Non si cancellano mai. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // 1 → 2: si ricorda la velocità; le partite di prima riprendono a velocità normale.
  1: (old) => ({ ...old, speed: 1 }),
};

// ---------- Versioni ----------

/** Impronta (FNV-1a, 32 bit) di regole, dati iniziali e ritmo. I testi non contano. */
export function dataVersion(content: LoadedContent): string {
  const text = JSON.stringify([content.rules, content.initialContent, content.pace]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** I tratti, con uno nuovo in fondo se il gioco o i dati sono cambiati. */
export function withCurrentSpan(spans: RuleSpan[], state: GameState, gameVersion: string, data: string): RuleSpan[] {
  const last = spans[spans.length - 1];
  if (last !== undefined && last.gameVersion === gameVersion && last.dataVersion === data) return spans;
  return [...spans, { fromTurn: state.turn, fromAction: state.history.length, gameVersion, dataVersion: data }];
}

// ---------- Lettura ----------

type Fields = Record<string, unknown>;

const STATUSES: readonly GameState['status'][] = ['running', 'ended-2127', 'ended-bankrupt', 'ended-abandoned'];

const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;
const has = (record: object, key: unknown): boolean => typeof key === 'string' && Object.hasOwn(record, key);

/**
 * Il primo punto in cui `value` non ha la struttura di `model`, o null. Il modello è una
 * partita nuova: ogni suo campo deve esserci, dello stesso tipo. Gli elementi di una
 * lista si confrontano con il primo del modello, se c'è.
 */
function shapeProblem(model: unknown, value: unknown, path: string): string | null {
  if (model === null) return value === undefined ? path : null; // per esempio nessun dilemma aperto: si controlla a parte
  if (Array.isArray(model)) {
    if (!Array.isArray(value)) return path;
    if (model.length === 0) return null;
    for (let i = 0; i < value.length; i++) {
      const problem = shapeProblem(model[0], value[i], `${path}[${i}]`);
      if (problem !== null) return problem;
    }
    return null;
  }
  if (isRecord(model)) {
    if (!isRecord(value)) return path;
    for (const key of Object.keys(model)) {
      const problem = shapeProblem(model[key], value[key], `${path}.${key}`);
      if (problem !== null) return problem;
    }
    return null;
  }
  return typeof value === typeof model ? null : path;
}

/**
 * Inizio dei problemi dovuti a contenuti che questo gioco non conosce. Gli identificativi
 * pubblicati non si tolgono mai: se la partita è stata fatta con dati diversi dai nostri,
 * vengono da una versione più nuova (vedi decodeSave).
 */
const UNKNOWN = 'sconosciuto: ';

/** Perché lo stato non si può riaprire con i contenuti di oggi, o null se si può. */
function stateProblem(value: unknown, content: LoadedContent): string | null {
  const shape = shapeProblem(createInitialState(0, content.initialContent), value, 'state');
  if (shape !== null) return `struttura: ${shape}`;
  const state = value as GameState;
  if (!Number.isInteger(state.turn)) return 'anno non intero';
  if (!STATUSES.includes(state.status)) return `stato della partita: ${String(state.status)}`;
  const validation = validateState(state);
  if (!validation.ok) return validation.errors[0] ?? 'stato non valido';

  // Ciò che la partita usa deve esistere ancora. Gli identificativi pubblicati non si tolgono mai
  // (pubblicati.json): questo controllo serve per i file modificati a mano o rovinati.
  const { rules, initialContent } = content;
  const lots = new Set(initialContent.plantLots.map((l) => l.id));
  if (state.openDilemmaId !== null && !has(rules.dilemmas, state.openDilemmaId)) return `${UNKNOWN}dilemma ${String(state.openDilemmaId)}`;
  for (const id of state.activePolicies) if (!has(rules.policies, id)) return `${UNKNOWN}politica ${String(id)}`;
  for (const lot of state.plantLots) if (!lots.has(lot.id)) return `${UNKNOWN}lotto ${lot.id}`;
  for (const project of state.projects) if (!has(rules.projects, project.definitionId)) return `${UNKNOWN}progetto ${String(project.definitionId)}`;

  // La prova vera: la partita può chiudere un altro anno. Si lavora su una copia, senza
  // il dilemma aperto, che fermerebbe il turno.
  // Se non ci riesce, con una partita di dati diversi il motivo più probabile è un contenuto nuovo.
  try {
    if (state.status === 'running') advanceTurn({ ...state, openDilemmaId: null }, rules);
  } catch (e) {
    return `${UNKNOWN}fine anno: ${e instanceof Error ? e.message : String(e)}`;
  }
  return null;
}

function saveProblem(data: Fields, version: number, content: LoadedContent): string | null {
  if (data['version'] !== version) return 'versione';
  if (!(typeof data['elapsedMs'] === 'number' && Number.isFinite(data['elapsedMs']) && data['elapsedMs'] >= 0)) return 'tempo trascorso';
  if (data['speed'] !== 1 && data['speed'] !== 2) return 'velocità';
  if (typeof data['savedAt'] !== 'string' || Number.isNaN(Date.parse(data['savedAt']))) return 'data';
  if (!Array.isArray(data['reactions'])) return 'reazioni';
  const spans = data['spans'];
  if (!Array.isArray(spans) || spans.length === 0) return 'tratti';
  for (const span of spans as unknown[]) {
    if (!isRecord(span) || !isCount(span['fromTurn']) || !isCount(span['fromAction'])) return 'tratti';
    if (typeof span['gameVersion'] !== 'string' || typeof span['dataVersion'] !== 'string') return 'tratti';
  }
  return stateProblem(data['state'], content);
}

/**
 * Legge una partita salvata. Non lancia mai: una partita che non si può riaprire è
 * `damaged`; una fatta con un formato più nuovo del nostro, o con dati più nuovi che usano
 * contenuti che non conosciamo, è `newer`.
 */
export function decodeSave(
  text: string,
  content: LoadedContent,
  options: { migrations?: Readonly<Record<number, Migration>>; version?: number } = {},
): Decoded {
  const { migrations = MIGRATIONS, version: target = SAVE_VERSION } = options;
  try {
    let data: unknown = JSON.parse(text);
    if (!isRecord(data) || data['format'] !== SAVE_FORMAT) return { kind: 'damaged', reason: 'formato' };
    const found = data['version'];
    if (!isCount(found) || found < 1) return { kind: 'damaged', reason: 'versione' };
    if (found > target) return { kind: 'newer', version: found };
    for (let v = found; v < target; v++) {
      const migrate = Object.hasOwn(migrations, v) ? migrations[v] : undefined;
      if (migrate === undefined) return { kind: 'damaged', reason: `manca la conversione dalla versione ${v}` };
      data = { ...migrate(data as Fields), version: v + 1 };
    }
    const problem = saveProblem(data as Fields, target, content);
    if (problem === null) return { kind: 'ok', save: data as unknown as CitySave };
    // Una scheda vecchia davanti a una partita della versione nuova: non è rovinata, è più nuova.
    // Trattarla da rovinata farebbe aprire la copia precedente e scrivere sopra i progressi.
    const spans = (data as Fields)['spans'] as RuleSpan[];
    if (problem.startsWith(UNKNOWN) && spans[spans.length - 1]!.dataVersion !== dataVersion(content)) return { kind: 'newer', version: target };
    return { kind: 'damaged', reason: problem };
  } catch (e) {
    return { kind: 'damaged', reason: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Legge la copia corrente e, se manca o è rovinata, quella precedente. Davanti a una
 * partita più nuova si ferma: aprire la precedente farebbe perdere i progressi.
 */
export function loadSave(store: Storage, content: LoadedContent): Loaded {
  try {
    let found = false;
    for (const from of ['current', 'previous'] as const) {
      const text = store.getItem(KEYS[from]);
      if (text === null) continue;
      found = true;
      const decoded = decodeSave(text, content);
      if (decoded.kind === 'ok') return { kind: 'ok', save: decoded.save, from };
      if (decoded.kind === 'newer') return decoded;
    }
    return found ? { kind: 'damaged' } : { kind: 'none' };
  } catch {
    return { kind: 'none' }; // archivio vietato: come se non ci fosse niente
  }
}

// ---------- Scrittura ----------

function write(store: Storage, key: string, text: string): boolean {
  try {
    store.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Salva la partita e conserva come precedente la copia corrente, solo se è valida. Non
 * scrive mai sopra una partita più nuova. Dà false se la partita non è stata salvata.
 */
export function writeSave(store: Storage, save: CitySave, content: LoadedContent): boolean {
  try {
    const current = store.getItem(KEYS.current);
    const decoded = current === null ? null : decodeSave(current, content);
    if (decoded?.kind === 'newer') return false;
    if (current !== null && decoded?.kind === 'ok') {
      write(store, KEYS.previous, current); // se non riesce, si prova comunque a salvare la partita
    } else {
      const previous = store.getItem(KEYS.previous);
      if (previous !== null && decodeSave(previous, content).kind === 'newer') return false;
    }
  } catch {
    return false; // senza poter leggere l'archivio non si sa che cosa si sovrascriverebbe
  }
  return write(store, KEYS.current, JSON.stringify(save));
}

/** Mette da parte una partita che non si può riaprire, così non va persa. */
export type AsideKind = 'newer' | 'damaged';

export const asideKey = (kind: AsideKind): string => (kind === 'newer' ? KEYS.asideNewer : KEYS.aside);

export function setAside(store: Storage, text: string, kind: AsideKind): boolean {
  return write(store, asideKey(kind), text);
}
