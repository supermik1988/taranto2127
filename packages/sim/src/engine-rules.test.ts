/** Regole del motore corrette con la scheda M1: ogni prova fallisce con il codice di prima. */
import { describe, expect, it } from 'vitest';
import { fakeContent } from './__fixtures__/fake-content.js';
import { fakeRules } from './__fixtures__/fake-rules.js';
import { closedYearBudget, forecastYear } from './budget.js';
import { applyDeltas } from './effects.js';
import { rewindProjectInPlace } from './projects.js';
import type { TurnRules } from './rules.js';
import { ActionError, advanceTurn, applyAction, createInitialState, type Action, type GameState } from './index.js';

const initial = (seed = 1): GameState => createInitialState(seed, fakeContent());
const years = (state: GameState, rules: TurnRules, n: number): GameState => {
  for (let i = 0; i < n; i++) state = advanceTurn(state, rules);
  return state;
};
const convert = (path: 'idle' | 'remediation' | 'green-steel' | 'energy', lotId = 'lotto-finto-a'): Action => ({ kind: 'convert-lot', lotId, path });

/** Bonifica che toglie 15 punti di suolo; acciaio che dà 40 posti e 8 punti di CO2. */
const lotRules = (): TurnRules => {
  const rules = fakeRules();
  rules.reversedOnClosure = ['climate.co2Emissions'];
  rules.projects['lotto-bonifica']!.operatingEffects.once.deltas = [{ target: 'districts.area-industriale.contaminatedSoil', amount: -15 }];
  rules.projects['lotto-acciaio-verde']!.operatingEffects.once = {
    deltas: [
      { target: 'climate.co2Emissions', amount: 8 },
      { target: 'districts.tamburi.belonging', amount: 3 },
    ],
    laborMoves: [{ from: 'unemployed', to: 'steel', count: 40 }],
  };
  return rules;
};
const workforce = (s: GameState): number =>
  Object.values(s.labor.employed).reduce((a, b) => a + b, 0) + s.labor.onWageSupport + s.labor.unemployed + s.labor.inTraining;

describe('lotti: gli effetti non si moltiplicano (M1, 1)', () => {
  it('un lotto bonificato non si bonifica di nuovo', () => {
    const rules = lotRules();
    let s = years(applyAction(initial(), convert('remediation'), rules), rules, 6);
    expect(s.plantLots[0]!.remediated).toBe(true);
    expect(s.districts['area-industriale'].contaminatedSoil).toBe(35);
    s = applyAction(s, convert('idle'), rules);
    expect(() => applyAction(s, convert('remediation'), rules)).toThrow(ActionError);
  });

  it('una bonifica rifatta dopo uno scandalo non dà due volte l’effetto sul suolo', () => {
    const rules = lotRules();
    let s = years(applyAction(initial(), convert('remediation'), rules), rules, 6);
    rewindProjectInPlace(s, s.projects[0]!, rules, 'permitting', 1);
    s = applyAction(s, convert('idle'), rules);
    s = years(applyAction(s, convert('remediation'), rules), rules, 6);
    expect(s.plantLots[0]!.remediated).toBe(true);
    expect(s.districts['area-industriale'].contaminatedSoil).toBe(35);
  });

  it('un’opera chiusa perde posti ed emissioni; ciò che è già cambiato in città resta, e non si ripete', () => {
    const rules = lotRules();
    const start = initial();
    let s = years(applyAction(start, convert('green-steel'), rules), rules, 5);
    expect(s.projects[0]!.phase).toBe('operating');
    expect(s.labor.employed.steel).toBe(140);
    expect(s.climate.co2Emissions).toBe(108);
    expect(s.districts.tamburi.belonging).toBe(53);
    for (let round = 0; round < 3; round++) {
      s = applyAction(s, convert('idle'), rules);
      expect(s.labor.employed.steel).toBe(100);
      expect(s.climate.co2Emissions).toBe(100);
      s = years(applyAction(s, convert('green-steel'), rules), rules, 5);
      expect(s.labor.employed.steel).toBe(140);
      expect(s.climate.co2Emissions).toBe(108);
      expect(s.districts.tamburi.belonging).toBe(53);
    }
    expect(workforce(s)).toBe(workforce(start));
  });

  it('se i disoccupati erano pochi, alla chiusura escono solo le persone entrate davvero', () => {
    const rules = lotRules();
    rules.projects['lotto-acciaio-verde']!.worksJobs.count = 0;
    let s = initial();
    s.labor.unemployed = 10;
    s = years(applyAction(s, convert('green-steel'), rules), rules, 5);
    expect(s.labor.employed.steel).toBe(110);
    s = applyAction(s, convert('idle'), rules);
    expect(s.labor.employed.steel).toBe(100);
    expect(s.labor.unemployed).toBe(10);
  });

  it('un’opera chiusa prima che gli effetti arrivino non li lascia in attesa', () => {
    const rules = lotRules();
    for (const phase of Object.values(rules.projects['lotto-acciaio-verde']!.phases)) phase.minTurns = phase.maxTurns = 0;
    let s = applyAction(initial(), convert('green-steel'), rules);
    expect(s.pendingEffects).toHaveLength(1);
    s = advanceTurn(applyAction(s, convert('idle'), rules), rules);
    expect(s.labor.employed.steel).toBe(100);
    expect(s.climate.co2Emissions).toBe(100);
  });

  it('un’opera tornata indietro per uno scandalo e poi annullata lascia andare i suoi posti, una volta', () => {
    const rules = lotRules();
    const start = initial();
    let s = years(applyAction(start, convert('green-steel'), rules), rules, 5);
    rewindProjectInPlace(s, s.projects[0]!, rules, 'permitting', 2);
    s = applyAction(s, { kind: 'cancel-project', projectId: s.projects[0]!.id }, rules);
    expect(s.labor.employed.steel).toBe(100);
    expect(s.climate.co2Emissions).toBe(100);
    expect(workforce(s)).toBe(workforce(start));
  });

  it('una partita salvata prima, senza il conto dei posti, li lascia andare secondo i dati', () => {
    const rules = lotRules();
    let s = years(applyAction(initial(), convert('green-steel'), rules), rules, 5);
    delete s.projects[0]!.steadyJobs;
    s = applyAction(s, convert('idle'), rules);
    expect(s.labor.employed.steel).toBe(100);
  });

  it('un’opera unica messa su un lotto, chiusa e rifatta altrove, non ridà i suoi effetti', () => {
    const rules = fakeRules();
    rules.projects['progetto-finto-senza-gara']!.unique = true;
    const again = (s: GameState, lotId?: string): GameState =>
      years(applyAction(s, { kind: 'start-project', definitionId: 'progetto-finto-senza-gara', ...(lotId !== undefined && { lotId }) }, rules), rules, 4);
    let s = again(initial(), 'lotto-finto-a');
    expect(s.economy.averageIncome).toBe(51);
    s = again(applyAction(s, convert('energy'), rules));
    expect(s.economy.averageIncome).toBe(51);
  });
});

describe('progetti legati a un lotto (M1, 2 e 8)', () => {
  it('le riconversioni non partono da start-project, con o senza lotto', () => {
    const rules = lotRules();
    for (const lotId of [undefined, 'lotto-finto-a']) {
      const action: Action = { kind: 'start-project', definitionId: 'lotto-acciaio-verde', ...(lotId !== undefined && { lotId }) };
      expect(() => applyAction(initial(), action, rules)).toThrow(ActionError);
    }
  });

  it('annullare il cantiere di un lotto lo riporta fermo, e la stessa strada si può riprendere', () => {
    const rules = lotRules();
    let s = years(applyAction(initial(), convert('remediation'), rules), rules, 1);
    s = applyAction(s, { kind: 'cancel-project', projectId: s.projects[0]!.id }, rules);
    expect(s.plantLots[0]).toMatchObject({ path: 'idle', progress: 0 });
    s = applyAction(s, convert('remediation'), rules);
    expect(s.plantLots[0]!.path).toBe('remediation');
  });
});

describe('scorciatoie e scandali (M1, 3 e 4)', () => {
  const start = (rules: TurnRules): GameState => {
    let s = advanceTurn(applyAction(initial(), { kind: 'start-project', definitionId: 'progetto-finto-8-anni' }, rules), rules);
    // Prima le autorizzazioni, poi la gara.
    for (let i = 0; i < 2; i++) s = applyAction(s, { kind: 'shortcut-phase', projectId: s.projects[0]!.id }, rules);
    return s;
  };

  it('due fasi saltate e scoperte insieme: si riparte dalla prima, in qualunque ordine si scoprano', () => {
    for (const order of [['permitting', 'tender'], ['tender', 'permitting']] as const) {
      const rules = fakeRules();
      const s = start(rules);
      const project = s.projects[0]!;
      expect(project.phase).toBe('works');
      for (const phase of order) rewindProjectInPlace(s, project, rules, phase, 2);
      expect(project, order.join()).toMatchObject({ phase: 'permitting', turnsLeftInPhase: 2, frozenTurns: 2 });
    }
  });

  it('un secondo scandalo non cancella il lavoro già rifatto nella fase più indietro', () => {
    const rules = fakeRules();
    const s = start(rules);
    const project = s.projects[0]!;
    rewindProjectInPlace(s, project, rules, 'permitting', 0);
    project.turnsLeftInPhase = 1;
    rewindProjectInPlace(s, project, rules, 'tender', 2);
    expect(project).toMatchObject({ phase: 'permitting', turnsLeftInPhase: 1, frozenTurns: 2 });
  });

  it('un progetto fermo per uno scandalo non si può accelerare', () => {
    const rules = fakeRules();
    const s = start(rules);
    rewindProjectInPlace(s, s.projects[0]!, rules, 'tender', 2);
    expect(() => applyAction(s, { kind: 'shortcut-phase', projectId: s.projects[0]!.id }, rules)).toThrow(ActionError);
  });
});

describe('la previsione di bilancio non svela gli scandali (M1, 5)', () => {
  const setup = (): { rules: TurnRules; state: GameState } => {
    const rules = fakeRules();
    rules.moral.scandal = { ...rules.moral.scandal, baseProbability: 1, maxProbability: 1 };
    rules.dilemmas['dilemma-finto']!.options['nascosta-legalita']!.scandalPenalty = { deltas: [{ target: 'economy.funds.own', amount: -10 }] };
    const state = initial();
    state.openDilemmaId = 'dilemma-finto';
    return { rules, state: applyAction(state, { kind: 'answer-dilemma', dilemmaId: 'dilemma-finto', optionId: 'nascosta-legalita' }, rules) };
  };

  it('la penale arriva con l’anno vero, non con la previsione', () => {
    const { rules, state } = setup();
    const forecast = forecastYear(state, rules);
    expect(forecast.entries.filter((e) => e.key === 'scandals')).toEqual([]);
    expect(forecast.end.own).toBe(state.economy.funds.own);
    expect(advanceTurn(state, rules).economy.funds.own).toBe(state.economy.funds.own - 10);
  });

  it('il conto dell’anno già chiuso invece la mostra', () => {
    const { rules, state } = setup();
    const closed = closedYearBudget(state, rules);
    expect(closed.entries.some((e) => e.key === 'scandals' && e.amount === -10)).toBe(true);
    expect(closed.end).toEqual(advanceTurn(state, rules).economy.funds);
  });
});

describe('politiche: il peso morale arriva quando si paga (M1, 6)', () => {
  const on: Action = { kind: 'set-policy', policyId: 'politica-verde', active: true };

  it('senza fondi non dà nulla; al primo anno pagato lo dà, una volta sola', () => {
    const rules = fakeRules();
    delete rules.policies['politica-verde']!.annualMoral;
    let s = initial();
    s.economy.funds.state = 0;
    s = years(applyAction(s, on, rules), rules, 2);
    expect(s.moral.byDimension.listening).toBe(0);
    expect(s.moral.reputation).toBe(0);
    s.economy.funds.state = 100;
    s = years(s, rules, 3);
    expect(s.moral.byDimension.listening).toBe(2);
    s = applyAction(s, { ...on, active: false }, rules);
    s = years(applyAction(s, on, rules), rules, 2);
    expect(s.moral.byDimension.listening).toBe(2);
  });

  it('spenta senza essere mai stata pagata e riaccesa, lo dà al primo anno pagato', () => {
    const rules = fakeRules();
    rules.policies['politica-verde']!.minYearsActive = 0;
    let s = initial();
    s.economy.funds.state = 0;
    s = advanceTurn(applyAction(s, on, rules), rules);
    s = applyAction(s, { ...on, active: false }, rules);
    s.economy.funds.state = 100;
    s = advanceTurn(applyAction(s, on, rules), rules);
    expect(s.moral.byDimension.listening).toBe(2);
  });
});

describe('fondi vincolati (M1, 7 e 10)', () => {
  it('una spesa europea nata da un effetto consuma la rata: alla scadenza non si toglie due volte', () => {
    const rules = fakeRules();
    let s = initial();
    s.economy.funds['eu-earmarked'] = 100;
    s.economy.euTranches = [
      { id: 'tardi', remaining: 60, expiresOnTurn: 9 },
      { id: 'presto', remaining: 40, expiresOnTurn: 0 },
    ];
    s = applyDeltas(s, [{ target: 'economy.funds.eu-earmarked', amount: -8 }]);
    expect(s.economy.euTranches.map((t) => t.remaining)).toEqual([60, 32]);
    expect(advanceTurn(s, rules).economy.funds['eu-earmarked']).toBe(60);
  });

  it('ciò che un fondo vincolato non copre lo pagano i fondi propri', () => {
    let s = initial();
    s.economy.funds = { own: 5, state: 3, 'eu-earmarked': 0, private: 0 };
    s = applyDeltas(s, [
      { target: 'economy.funds.state', amount: -10 },
      { target: 'economy.funds.eu-earmarked', amount: -2 },
    ]);
    expect(s.economy.funds).toEqual({ own: -4, state: 0, 'eu-earmarked': 0, private: 0 });
  });
});

describe('azioni non ancora costruite (M1, 9)', () => {
  it('trattative e risposte alle proteste sono rifiutate e non entrano nella storia', () => {
    const s = initial();
    const actions: Action[] = [
      { kind: 'negotiate', factionId: 'inventata', offerId: 'x' },
      { kind: 'answer-protest', protestId: 'inventata', response: 'meet' },
    ];
    for (const action of actions) expect(() => applyAction(s, action, fakeRules())).toThrow(ActionError);
    expect(s.history).toEqual([]);
  });
});
