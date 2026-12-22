/**
 * Una partita di riferimento con i dati veri: 45 anni di azioni fisse e l'impronta dello stato
 * finale. Se cade, le regole o i dati sono cambiati e le partite salvate si rigiocherebbero
 * diverse. Se il cambio è voluto: alza `calibrationVersion` in `partenza.json`, poi aggiorna qui.
 */
import { ActionError, advanceTurn, applyAction, createInitialState, type Action, type GameState } from '@taranto2127/sim';
import { expect, it } from 'vitest';
import { loadContent } from './index.js';

const REFERENCE = { calibrationVersion: '0.3-stime', print: '5e48a85c' };

/** FNV-1a a 32 bit del testo. */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

it('la partita di riferimento finisce sempre nello stesso stato', () => {
  const { initialContent, rules } = loadContent();
  const plan: Record<number, Action[]> = {
    0: [
      { kind: 'convert-lot', lotId: initialContent.plantLots[0]!.id, path: 'remediation' },
      { kind: 'set-policy', policyId: 'dati-aperti-aria', active: true },
    ],
    2: [{ kind: 'convert-lot', lotId: initialContent.plantLots[1]!.id, path: 'green-steel' }],
    4: [{ kind: 'start-project', definitionId: 'fascia-verde-tamburi' }],
    8: [{ kind: 'convert-lot', lotId: initialContent.plantLots[2]!.id, path: 'energy' }],
    25: [{ kind: 'convert-lot', lotId: initialContent.plantLots[1]!.id, path: 'sea-culture' }],
  };
  let state: GameState = createInitialState(2127, initialContent);
  let refused = 0;
  const act = (action: Action) => {
    try {
      state = applyAction(state, action, rules);
    } catch (error) {
      if (!(error instanceof ActionError)) throw error;
      refused++;
    }
  };
  while (state.turn < 45 && state.status === 'running') {
    if (state.openDilemmaId !== null) {
      // Un anno la prima opzione, un anno l'ultima: così entrano anche le scelte nascoste.
      const options = Object.keys(rules.dilemmas[state.openDilemmaId]!.options);
      act({ kind: 'answer-dilemma', dilemmaId: state.openDilemmaId, optionId: options[state.turn % 2 === 0 ? 0 : options.length - 1]! });
    }
    for (const action of plan[state.turn] ?? []) act(action);
    const skippable = state.projects.find((p) => p.phase === 'permitting' && p.frozenTurns === 0);
    if (state.turn === 6 && skippable !== undefined) act({ kind: 'shortcut-phase', projectId: skippable.id });
    state = advanceTurn(state, rules);
  }
  // La partita deve restare interessante: opere finite, dilemmi risolti, nessuna azione rifiutata.
  expect(refused).toBe(0);
  expect(state.turn).toBe(45);
  expect(state.projects.some((p) => p.phase === 'operating')).toBe(true);
  expect(state.history.filter((h) => h.action.kind === 'answer-dilemma').length).toBeGreaterThan(5);
  expect({ calibrationVersion: state.calibrationVersion, print: fingerprint(JSON.stringify(state)) }).toEqual(REFERENCE);
});
