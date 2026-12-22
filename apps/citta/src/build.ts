/**
 * Costruire su un lotto (T2b): che cosa si può fare, quanto dura, quanto costa, che cosa cambia.
 * Funzioni pure: le regole sono quelle del motore, provate su una copia della partita che poi si butta.
 */
import type { LoadedContent } from '@taranto2127/content';
import { costByFund, describeChange, describeMove, fmt, projectForecast, type FundCost } from '@taranto2127/play/describe';
import {
  BUILD_PHASES,
  applyAction,
  civicFactor,
  forecastYear,
  lotPressure,
  scaleBeneficial,
  type Action,
  type ActivePath,
  type BuildPhase,
  type Delta,
  type DistrictId,
  type EffectSet,
  type FundKind,
  type GameState,
  type PlantLot,
  type Project,
} from '@taranto2127/sim';
import { T } from './texts.js';

/** Sotto questa differenza, in punti da 0 a 100, l'aria si dice uguale a prima. */
export const AIR_SAME = 0.05;

const lotOf = (state: GameState, lotId: string): PlantLot | undefined => state.plantLots.find((l) => l.id === lotId);

/** Il progetto che occupa un lotto: in cantiere o già in funzione. */
export const projectOn = (state: GameState, lotId: string): Project | undefined =>
  state.projects.find((p) => p.lotId === lotId && p.phase !== 'cancelled');

/** La partita dopo un'azione, oppure null se il motore la rifiuta. */
function after(state: GameState, action: Action, content: LoadedContent): GameState | null {
  try {
    return applyAction(state, action, content.rules);
  } catch {
    return null;
  }
}

/** Quante persone in più resterebbero senza lavoro subito dopo l'azione. */
const jobsLost = (before: GameState, next: GameState): number => Math.max(0, next.labor.unemployed - before.labor.unemployed);

/** A partita finita non si costruisce più. Con un dilemma aperto sì: il motore lo ammette. */
export const canBuild = (state: GameState): boolean => state.status === 'running';

// ---------- Avanzamento ----------

export interface LotProgress {
  project: Project;
  phases: { phase: BuildPhase | 'operating'; status: 'done' | 'now' | 'todo' }[];
  /** Anni che mancano alla fine della fase in corso; 0 se l'opera è in funzione. */
  yearsLeft: number;
  /** Perché quest'anno non avanza, o null. */
  blocked: string | null;
  canSkip: boolean;
}

/** Perché un cantiere resterebbe fermo chiudendo quest'anno. */
function stallOf(state: GameState, project: Project, content: LoadedContent): { reason: 'frozen' | 'funds' | 'capacity'; fund: string } | null {
  const stalled = forecastYear(state, content.rules).stalled.find((s) => s.projectId === project.id);
  if (stalled === undefined) return null;
  const spec = content.rules.projects[project.definitionId]!.phases[project.phase as BuildPhase];
  return { reason: stalled.reason, fund: T.build.funds[spec.fund].toLowerCase() };
}

export function lotProgress(state: GameState, content: LoadedContent, lotId: string): LotProgress | null {
  const project = projectOn(state, lotId);
  if (project === undefined) return null;
  const definition = content.rules.projects[project.definitionId]!;
  const order = [...BUILD_PHASES.filter((p) => definition.phases[p].maxTurns > 0), 'operating' as const];
  const now = order.indexOf(project.phase as BuildPhase | 'operating');
  const stall = project.phase === 'operating' ? null : stallOf(state, project, content);
  let blocked: string | null = null;
  if (project.frozenTurns > 0) blocked = T.build.frozen(project.frozenTurns);
  else if (stall?.reason === 'funds') blocked = T.build.stalled.funds(stall.fund);
  else if (stall?.reason === 'capacity') blocked = T.build.stalled.capacity;
  return {
    project,
    phases: order.map((phase, i) => ({ phase, status: i < now ? 'done' : i === now ? 'now' : 'todo' })),
    yearsLeft: project.turnsLeftInPhase,
    blocked,
    canSkip: (project.phase === 'permitting' || project.phase === 'tender') && project.frozenTurns === 0,
  };
}

// ---------- Effetti ----------

export interface PlaceEffects {
  /** null: tutta la città. */
  district: DistrictId | null;
  name: string;
  good: string[];
  bad: string[];
}

/** Lo decide il motore: moltiplicati per zero, spariscono solo gli effetti che migliorano la città. */
const isGoodDelta = (delta: Delta): boolean => delta.amount !== 0 && scaleBeneficial({ deltas: [delta] }, 0).deltas[0]!.amount === 0;

/**
 * Di quanto si sposta, con gli anni, l'aria di ogni quartiere se il lotto prende questa strada ('idle': resta
 * fermo). Si parte dall'opera in funzione o dal lotto fermo: la polvere di un cantiere passa, e non conta.
 */
export function airChange(state: GameState, content: LoadedContent, lotId: string, path: ActivePath | 'idle'): Partial<Record<DistrictId, number>> {
  const { rules } = content;
  const { cleanValue, lotWeights } = rules.city.air;
  const withLot = (to: ActivePath | 'idle'): GameState => ({
    ...state,
    projects: state.projects.filter((p) => p.lotId !== lotId),
    plantLots: state.plantLots.map((l) => (l.id === lotId ? { ...l, path: to, progress: to === 'idle' ? 0 : 1, remediated: l.remediated || to === 'remediation' } : l)),
  });
  const now = projectOn(state, lotId)?.phase === 'operating' ? (lotOf(state, lotId)?.path ?? 'idle') : 'idle';
  const target = (s: GameState, id: DistrictId): number => {
    const pressure = s.plantLots.reduce((sum, l) => sum + lotPressure(s, l, rules) * (lotWeights[l.id]?.[id] ?? 0), 0);
    return Math.min(100, Math.max(0, cleanValue - pressure));
  };
  const districts = Object.keys(lotWeights[lotId] ?? {}) as DistrictId[];
  return Object.fromEntries(districts.map((id) => [id, target(withLot(path), id) - target(withLot(now), id)]));
}

/** Il quartiere su cui l'aria di un lotto pesa di più. */
export function nearestDistrict(content: LoadedContent, lotId: string): DistrictId | null {
  const weights = Object.entries(content.rules.city.air.lotWeights[lotId] ?? {}) as [DistrictId, number][];
  return weights.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Gli effetti «una volta» che arriverebbero davvero: rifare sullo stesso lotto un'opera già
 * aperta ridà solo ciò che la chiusura aveva tolto (come openingEffects nel motore).
 */
function openingOf(state: GameState, content: LoadedContent, lotId: string, definitionId: string): EffectSet {
  const { once } = content.rules.projects[definitionId]!.operatingEffects;
  const given = state.projects.some((p) => p.lotId === lotId && p.definitionId === definitionId && p.onceEffectsApplied);
  const reversed = content.rules.reversedOnClosure ?? [];
  return given ? { ...once, deltas: once.deltas.filter((d) => reversed.includes(d.target)) } : once;
}

/** Che cosa cambia prendendo una strada, compreso ciò che finisce con l'opera che c'è adesso. 'idle': si chiude e basta. */
export function effectsByPlace(state: GameState, content: LoadedContent, lotId: string, path: ActivePath | 'idle'): PlaceEffects[] {
  const places = new Map<DistrictId | null, PlaceEffects>();
  const put = (district: DistrictId | null, good: boolean, text: string) => {
    const name = district === null ? T.build.city : (content.texts.districts[district]?.nome ?? district);
    const place = places.get(district) ?? { district, name, good: [], bad: [] };
    place[good ? 'good' : 'bad'].push(text);
    places.set(district, place);
  };
  /** `ends`: l'effetto smette di arrivare, quindi un vantaggio diventa uno svantaggio e viceversa. */
  const putDelta = (delta: Delta, suffix: string, ends = false) => {
    const parts = delta.target.split('.');
    const money = parts[0] === 'economy' && parts[1] === 'funds';
    const text = money
      ? `${T.build.funds[parts[2] as FundKind].toLowerCase()} ${delta.amount > 0 ? '+' : ''}${fmt(delta.amount, 1)} ${T.top.millions}`
      : describeChange(parts.at(-1)!, delta.amount);
    put(parts[0] === 'districts' ? (parts[1] as DistrictId) : null, isGoodDelta(delta) !== ends, ends ? T.build.ends(`${text}${suffix}`) : `${text}${suffix}`);
  };
  // Come nel turno: con poca fiducia gli effetti buoni rendono meno.
  const yearly = (definitionId: string): Delta[] =>
    scaleBeneficial(content.rules.projects[definitionId]!.operatingEffects.everyYear, civicFactor(state, content.rules.city)).deltas;

  const opening = path === 'idle' ? null : openingOf(state, content, lotId, content.rules.lotConversion[path]);
  for (const move of opening?.laborMoves ?? []) {
    const good = scaleBeneficial({ deltas: [], laborMoves: [move] }, 0).laborMoves?.[0]?.count === 0;
    put(null, good, T.build.upTo(describeMove(move)));
  }
  for (const [id, amount] of Object.entries(airChange(state, content, lotId, path)) as [DistrictId, number][]) {
    if (Math.abs(amount) >= AIR_SAME) putDelta({ target: `districts.${id}.airQuality`, amount }, ` ${T.build.overTime}`);
  }
  // L'aria «una volta» si riassorbe: conta quella a cui il quartiere arriva con gli anni, già detta sopra.
  for (const delta of opening?.deltas ?? []) if (!delta.target.endsWith('.airQuality')) putDelta(delta, '');
  if (path !== 'idle') for (const delta of yearly(content.rules.lotConversion[path])) putDelta(delta, ` ${T.build.everyYear}`);

  // L'opera che c'è adesso chiude: finiscono i suoi effetti annuali e tornano indietro quelli che il motore toglie.
  const closing = projectOn(state, lotId);
  if (closing !== undefined) {
    if (closing.phase === 'operating') for (const delta of yearly(closing.definitionId)) putDelta(delta, ` ${T.build.everyYear}`, true);
    // Anche un'opera riportata indietro da uno scandalo ha già dato i suoi effetti: annullarla li toglie.
    const arrived = closing.onceEffectsApplied && !state.pendingEffects.some((e) => e.sourceId === closing.id);
    const reversed = content.rules.reversedOnClosure ?? [];
    for (const delta of arrived ? content.rules.projects[closing.definitionId]!.operatingEffects.once.deltas : []) {
      if (reversed.includes(delta.target)) putDelta({ ...delta, amount: -delta.amount }, ` ${T.build.byClosing}`);
    }
  }

  // Prima i quartieri, nell'ordine dei dati; in fondo tutta la città.
  const order = Object.keys(content.texts.districts);
  const rank = (p: PlaceEffects) => (p.district === null ? order.length : order.indexOf(p.district));
  return [...places.values()].sort((a, b) => rank(a) - rank(b));
}

// ---------- Strade ----------

export interface PathOption {
  path: ActivePath;
  /** Perché non si può scegliere, o null. */
  impossible: string | null;
  minYears: number;
  maxYears: number;
  minCost: number;
  maxCost: number;
  steadyJobs: number;
  /** Il quartiere più toccato dall'aria del lotto e di quanto cambia. */
  air: { district: string; change: number } | null;
}

export const PATHS = (content: LoadedContent): ActivePath[] => Object.keys(content.rules.lotConversion) as ActivePath[];

function whyNot(state: GameState, content: LoadedContent, lotId: string, path: ActivePath): string | null {
  const lot = lotOf(state, lotId);
  if (lot?.path === path) return T.build.already;
  if (path === 'remediation' && lot?.remediated === true) return T.build.alreadyClean;
  return after(state, { kind: 'convert-lot', lotId, path }, content) === null ? T.build.impossible : null;
}

/** Le strade di un lotto, con gli stessi quattro dati per ognuna: nessuna è presentata come migliore. */
export function lotOptions(state: GameState, content: LoadedContent, lotId: string): PathOption[] {
  const nearest = nearestDistrict(content, lotId);
  return PATHS(content).map((path) => {
    const definition = content.rules.projects[content.rules.lotConversion[path]]!;
    const { minYears, maxYears, minCost, maxCost } = projectForecast(definition);
    return {
      path,
      impossible: whyNot(state, content, lotId, path),
      minYears,
      maxYears,
      minCost,
      maxCost,
      steadyJobs: (definition.operatingEffects.once.laborMoves ?? []).reduce((sum, m) => sum + m.count, 0),
      air: nearest === null ? null : { district: content.texts.districts[nearest]?.nome ?? nearest, change: airChange(state, content, lotId, path)[nearest] ?? 0 },
    };
  });
}

export interface LotPlan {
  path: ActivePath;
  description: string;
  impossible: string | null;
  minYears: number;
  maxYears: number;
  phases: { phase: BuildPhase; min: number; max: number }[];
  costs: (FundCost & { available: number })[];
  worksJobs: number;
  effects: PlaceEffects[];
  /** Che cosa sapere prima di confermare: cantieri che si annullano, posti persi, attese. */
  warnings: string[];
}

/** L'anteprima completa di una strada, prima della conferma. */
export function lotPlan(state: GameState, content: LoadedContent, lotId: string, path: ActivePath): LotPlan {
  const definitionId = content.rules.lotConversion[path];
  const definition = content.rules.projects[definitionId]!;
  const { minYears, maxYears } = projectForecast(definition);
  const next = after(state, { kind: 'convert-lot', lotId, path }, content);
  const warnings: string[] = [];
  if (next !== null) {
    const current = projectOn(state, lotId);
    if (current !== undefined) warnings.push(current.phase === 'operating' ? T.build.replacesOpen : T.build.replacesWorks);
    const lost = jobsLost(state, next);
    if (lost > 0) warnings.push(T.build.jobsLost(fmt(lost)));
    const started = projectOn(next, lotId);
    const stall = started === undefined || started.phase === 'operating' ? null : stallOf(next, started, content);
    if (stall?.reason === 'funds') warnings.push(T.build.waitsForFunds(stall.fund));
    if (stall?.reason === 'capacity') warnings.push(T.build.waitsForOffices);
  }
  return {
    path,
    description: content.texts.projects[definitionId]?.descrizione ?? '',
    impossible: whyNot(state, content, lotId, path),
    minYears,
    maxYears,
    phases: BUILD_PHASES.filter((p) => definition.phases[p].maxTurns > 0).map((phase) => ({ phase, min: definition.phases[phase].minTurns, max: definition.phases[phase].maxTurns })),
    costs: costByFund(definition).map((c) => ({ ...c, available: state.economy.funds[c.fund] })),
    worksJobs: definition.worksJobs.count,
    effects: effectsByPlace(state, content, lotId, path),
    warnings,
  };
}

// ---------- Scorciatoia e fermata ----------

export interface Shortcut {
  action: Action;
  phase: 'permitting' | 'tender';
  years: number;
  saved: number;
}

/** Che cosa si salta e che cosa si guadagna. Il rischio non si calcola e non si dice. */
export function shortcutOn(state: GameState, content: LoadedContent, lotId: string): Shortcut | null {
  const project = projectOn(state, lotId);
  if (!canBuild(state) || project === undefined || project.frozenTurns > 0 || (project.phase !== 'permitting' && project.phase !== 'tender')) return null;
  const spec = content.rules.projects[project.definitionId]!.phases[project.phase];
  return {
    action: { kind: 'shortcut-phase', projectId: project.id },
    phase: project.phase,
    years: project.turnsLeftInPhase,
    saved: project.turnsLeftInPhase * spec.annualCost,
  };
}

export interface Stop {
  action: Action;
  /** true: l'opera è già in funzione. */
  open: boolean;
  jobsLost: number;
  /** Che cosa cambia chiudendo; vuoto per un cantiere che non ha ancora dato effetti. */
  effects: PlaceEffects[];
}

/** Fermare il cantiere o chiudere l'opera di un lotto: l'azione e chi ci perde il posto. */
export function stopOn(state: GameState, content: LoadedContent, lotId: string): Stop | null {
  const project = projectOn(state, lotId);
  if (project === undefined) return null;
  const action: Action = { kind: 'convert-lot', lotId, path: 'idle' };
  const next = after(state, action, content);
  return next === null ? null : {
    action,
    open: project.phase === 'operating',
    jobsLost: jobsLost(state, next),
    effects: effectsByPlace(state, content, lotId, 'idle'),
  };
}
