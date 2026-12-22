import { loadContent } from '@taranto2127/content';
import { advanceTurn, applyAction, createInitialState, forecastYear, type Action, type GameState } from '@taranto2127/sim';
import { describe, expect, it } from 'vitest';
import { PATHS, airChange, lotOptions, lotPlan, lotProgress, nearestDistrict, projectOn, shortcutOn, stopOn } from './build.js';
import { T } from './texts.js';

const content = loadContent();
const { rules } = content;
const LOT = 'lotto-parchi-minerali';
const fresh = () => createInitialState(7, content.initialContent);
const act = (s: GameState, a: Action) => applyAction(s, a, rules);
const convert = (s: GameState, path: 'energy' | 'remediation' | 'green-steel' | 'sea-culture', lotId = LOT) => act(s, { kind: 'convert-lot', lotId, path });

/** Chiude un anno; ai dilemmi dà la prima risposta. */
function year(s: GameState): GameState {
  const open = s.openDilemmaId;
  return advanceTurn(open === null ? s : act(s, { kind: 'answer-dilemma', dilemmaId: open, optionId: Object.keys(rules.dilemmas[open]!.options)[0]! }), rules);
}
function until(s: GameState, done: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 40 && !done(s); i++) s = year(s);
  expect(done(s)).toBe(true);
  return s;
}
const phaseIs = (phase: string) => (s: GameState) => projectOn(s, LOT)?.phase === phase;

describe('strade di un lotto', () => {
  it('le quattro strade hanno gli stessi dati e all’inizio sono tutte possibili', () => {
    const options = lotOptions(fresh(), content, LOT);
    expect(options.map((o) => o.path)).toEqual(PATHS(content));
    expect(options).toHaveLength(4);
    for (const o of options) {
      expect(o.impossible).toBeNull();
      expect(o.minYears).toBeGreaterThan(0);
      expect(o.maxCost).toBeGreaterThanOrEqual(o.minCost);
      expect(o.air?.district).toBe(content.texts.districts['tamburi']!.nome);
    }
  });

  it('dice perché una strada non si può scegliere', () => {
    const building = convert(fresh(), 'energy');
    expect(lotOptions(building, content, LOT).find((o) => o.path === 'energy')!.impossible).toBe(T.build.already);
    const clean = structuredClone(fresh());
    clean.plantLots.find((l) => l.id === LOT)!.remediated = true;
    expect(lotOptions(clean, content, LOT).find((o) => o.path === 'remediation')!.impossible).toBe(T.build.alreadyClean);
    // Ogni altro rifiuto del motore ha comunque una spiegazione.
    expect(lotOptions({ ...fresh(), status: 'ended-2127' }, content, LOT).every((o) => o.impossible !== null)).toBe(true);
  });

  it('guardare non cambia la partita', () => {
    const s = convert(fresh(), 'energy');
    const before = structuredClone(s);
    lotOptions(s, content, LOT);
    for (const p of PATHS(content)) lotPlan(s, content, LOT, p);
    lotProgress(s, content, LOT);
    stopOn(s, content, LOT);
    expect(s).toEqual(before);
  });
});

describe('anteprima', () => {
  it('il costo per fondo, sommato, è il costo del confronto', () => {
    for (const option of lotOptions(fresh(), content, LOT)) {
      const { costs } = lotPlan(fresh(), content, LOT, option.path);
      expect(costs.reduce((sum, c) => sum + c.minCost, 0)).toBeCloseTo(option.minCost);
      expect(costs.reduce((sum, c) => sum + c.maxCost, 0)).toBeCloseTo(option.maxCost);
      for (const c of costs) expect(c.available).toBe(fresh().economy.funds[c.fund]);
    }
    expect(lotPlan(fresh(), content, LOT, 'sea-culture').costs.map((c) => c.fund).sort()).toEqual(['eu-earmarked', 'state']);
  });

  it('mette tra i vantaggi ciò che migliora la città, anche quando il numero scende', () => {
    const { effects } = lotPlan(fresh(), content, LOT, 'remediation');
    const tamburi = effects.find((e) => e.district === 'tamburi')!;
    expect(tamburi.good.some((t) => t.startsWith('esposizione -'))).toBe(true);
    expect(tamburi.bad).toEqual([]);
    const steel = lotPlan(fresh(), content, LOT, 'green-steel').effects;
    expect(steel.find((e) => e.district === 'tamburi')!.bad.some((t) => t.startsWith('aria -'))).toBe(true);
    const city = steel.at(-1)!;
    expect(city.district).toBeNull();
    expect(city.bad.some((t) => t.startsWith('emissioni +'))).toBe(true);
    expect(city.good.some((t) => t.includes('siderurgia'))).toBe(true);
  });

  it('l’aria prevista è quella a cui arriva il motore', () => {
    const lotId = LOT;
    const id = nearestDistrict(content, lotId)!;
    const start = fresh();
    const done = (s: GameState): GameState => ({ ...s, plantLots: s.plantLots.map((l) => (l.id === lotId ? { ...l, path: 'remediation', progress: 1, remediated: true } : l)) });
    // Stessa partita con e senza la bonifica finita, finché l'aria si assesta.
    let without = start;
    let withIt = done(start);
    for (let i = 0; i < 60; i++) {
      without = { ...year(without), status: 'running' };
      withIt = { ...year(withIt), status: 'running' };
    }
    const reached = withIt.districts[id].airQuality - without.districts[id].airQuality;
    expect(Math.abs(reached - airChange(start, content, lotId, 'remediation')[id]!)).toBeLessThan(1);
  });

  it('l’aria prevista non cambia mentre il cantiere va avanti: la polvere passa', () => {
    const s = convert(fresh(), 'energy');
    const expected = airChange(fresh(), content, LOT, 'green-steel');
    expect(airChange(s, content, LOT, 'green-steel')).toEqual(expected);
    expect(airChange(until(s, phaseIs('works')), content, LOT, 'green-steel')).toEqual(expected);
  });

  it('gli effetti annuali buoni sono quelli del turno, ridotti se la fiducia è poca', () => {
    const s = fresh();
    for (const d of Object.values(s.districts)) d.trust = 0;
    const own = lotPlan(s, content, LOT, 'green-steel').effects.at(-1)!.good.find((t) => t.startsWith('fondi propri'))!;
    const full = rules.projects[rules.lotConversion['green-steel']]!.operatingEffects.everyYear.deltas.find((d) => d.target === 'economy.funds.own')!.amount;
    expect(own).toContain(`+${(full * rules.city.civic.minFactor).toFixed(1).replace('.', ',')} `);
  });

  it('chiudere un’opera in funzione dice che cosa finisce, cambiando strada o fermandola', () => {
    const clean = until(convert(fresh(), 'remediation'), phaseIs('operating'));
    for (const effects of [lotPlan(clean, content, LOT, 'energy').effects, stopOn(clean, content, LOT)!.effects]) {
      expect(effects.find((e) => e.district === 'tamburi')!.bad.some((t) => t.startsWith('finisce: esposizione -'))).toBe(true);
      expect(effects.at(-1)!.bad.some((t) => t.startsWith('finisce: fondi propri +'))).toBe(true);
    }
    // L'acciaio che chiude toglie anche le sue emissioni.
    const opened = until(convert(fresh(), 'green-steel'), phaseIs('operating'));
    const falls = (s: GameState) => stopOn(s, content, LOT)!.effects.at(-1)!.good.some((t) => t.startsWith('emissioni -') && t.endsWith(T.build.byClosing));
    let settled = opened;
    while (settled.pendingEffects.some((e) => e.sourceId === projectOn(settled, LOT)!.id)) settled = year(settled);
    expect(falls({ ...settled, openDilemmaId: null })).toBe(true);
    // Vale anche se uno scandalo l'ha riportato in autorizzazione: il motore le toglie lo stesso.
    const back = { ...structuredClone(settled), openDilemmaId: null };
    Object.assign(projectOn(back, LOT)!, { phase: 'permitting', turnsLeftInPhase: 2, frozenTurns: 2 });
    expect(falls(back)).toBe(true);
    expect(act(back, stopOn(back, content, LOT)!.action).climate.co2Emissions).toBeLessThan(back.climate.co2Emissions);
    // Un cantiere non ancora aperto non toglie niente.
    expect(stopOn(convert(fresh(), 'energy'), content, LOT)!.effects).toEqual([]);
  });

  it('rifare un’opera già aperta non promette due volte gli stessi effetti', () => {
    const s = convert(fresh(), 'remediation');
    s.projects[0]!.onceEffectsApplied = true;
    const stopped = act(s, { kind: 'convert-lot', lotId: LOT, path: 'idle' });
    const has = (g: GameState, what: string) => lotPlan(g, content, LOT, 'remediation').effects.some((e) => e.good.some((t) => t.startsWith(what) && !t.endsWith(T.build.everyYear)));
    for (const what of ['terreni contaminati', 'esposizione', 'fiducia']) expect([has(fresh(), what), has(stopped, what)], what).toEqual([true, false]);
  });

  it('avverte se il cantiere partirebbe fermo, con il fondo che manca', () => {
    expect(lotPlan(fresh(), content, LOT, 'energy').warnings).toEqual([]);
    const poor = structuredClone(fresh());
    poor.economy.funds.state = 0;
    expect(lotPlan(poor, content, LOT, 'energy').warnings).toEqual([T.build.waitsForFunds('fondo statale')]);
    const busy = structuredClone(fresh());
    busy.economy.spendingCapacity = 0;
    expect(lotPlan(busy, content, LOT, 'energy').warnings).toEqual([T.build.waitsForOffices]);
  });

  it('avverte che il cantiere di adesso si annulla e quante persone perdono il posto', () => {
    const works = until(convert(fresh(), 'energy'), phaseIs('works'));
    const { warnings } = lotPlan(works, content, LOT, 'remediation');
    expect(warnings).toContain(T.build.replacesWorks);
    expect(warnings).toContain(T.build.jobsLost(String(projectOn(works, LOT)!.localHires)));
  });
});

describe('cantiere', () => {
  it('un lotto fermo non ha avanzamento, uno avviato mostra fase e anni che mancano', () => {
    expect(lotProgress(fresh(), content, LOT)).toBeNull();
    const s = convert(fresh(), 'energy');
    const p = lotProgress(s, content, LOT)!;
    expect(p.phases.filter((x) => x.status === 'now')).toHaveLength(1);
    expect(p.phases.at(-1)!.phase).toBe('operating');
    expect(p.yearsLeft).toBe(s.projects[0]!.turnsLeftInPhase);
    expect(p.blocked).toBeNull();
    const open = lotProgress(until(s, phaseIs('operating')), content, LOT)!;
    expect(open.phases.at(-1)!.status).toBe('now');
    expect(open.phases.slice(0, -1).every((x) => x.status === 'done')).toBe(true);
  });

  it('se mancano i soldi dice quale fondo', () => {
    const s = convert(fresh(), 'energy');
    s.economy.funds.state = 0;
    expect(lotProgress(s, content, LOT)!.blocked).toBe(T.build.stalled.funds('fondo statale'));
  });

  it('dice perché è fermo, e il motore lo tiene fermo davvero', () => {
    const s = convert(fresh(), 'energy');
    s.economy.spendingCapacity = 0;
    expect(forecastYear(s, rules).stalled).toHaveLength(1);
    expect(lotProgress(s, content, LOT)!.blocked).toBe(T.build.stalled.capacity);
    const frozen = structuredClone(s);
    frozen.projects[0]!.frozenTurns = 2;
    expect(lotProgress(frozen, content, LOT)!.blocked).toBe(T.build.frozen(2));
  });

  it('la scorciatoia c’è solo in autorizzazione e gara, e vale quanto dice', () => {
    const s = convert(fresh(), 'remediation');
    expect(shortcutOn(s, content, LOT)).toBeNull();
    const permitting = until(s, phaseIs('permitting'));
    const cut = shortcutOn(permitting, content, LOT)!;
    expect(cut.phase).toBe('permitting');
    expect(cut.years).toBe(projectOn(permitting, LOT)!.turnsLeftInPhase);
    expect(cut.saved).toBeCloseTo(cut.years * rules.projects[rules.lotConversion.remediation]!.phases.permitting.annualCost);
    expect(projectOn(act(permitting, cut.action), LOT)!.phase).not.toBe('permitting');
    const frozen = structuredClone(permitting);
    projectOn(frozen, LOT)!.frozenTurns = 1;
    expect(shortcutOn(frozen, content, LOT)).toBeNull();
  });

  it('fermare libera il lotto, e il conto dei posti persi è quello del motore', () => {
    expect(stopOn(fresh(), content, LOT)).toBeNull();
    for (const phase of ['works', 'operating']) {
      const s = until(convert(fresh(), 'energy'), phaseIs(phase));
      const stop = stopOn(s, content, LOT)!;
      expect(stop.open).toBe(phase === 'operating');
      const next = act(s, stop.action);
      expect(projectOn(next, LOT)).toBeUndefined();
      expect(next.plantLots.find((l) => l.id === LOT)!.path).toBe('idle');
      expect(stop.jobsLost).toBe(next.labor.unemployed - s.labor.unemployed);
    }
  });
});
