/** Aiuti per le prove: non entrano nel gioco. */
import type { LoadedContent } from '@taranto2127/content';
import { advanceTurn, applyAction, createInitialState } from '@taranto2127/sim';
import { SAVE_FORMAT, SAVE_VERSION, dataVersion, type CitySave } from './save.js';

export interface MemoryStorage extends Storage {
  keys(): string[];
}

/** Un archivio del browser finto, in memoria. */
export function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    keys: () => [...data.keys()],
  };
}

/** Una partita vera, salvata da questa stessa versione: seme 7, un cantiere avviato, tre anni chiusi; ai dilemmi si dà la prima risposta ammessa. */
export function sampleSave(content: LoadedContent, overrides: Partial<CitySave> = {}): CitySave {
  const { rules } = content;
  let state = createInitialState(7, content.initialContent);
  state = applyAction(state, { kind: 'convert-lot', lotId: state.plantLots[0]!.id, path: 'energy' }, rules);
  while (state.turn < 3) {
    const open = state.openDilemmaId;
    if (open !== null) {
      state = applyAction(state, { kind: 'answer-dilemma', dilemmaId: open, optionId: Object.keys(rules.dilemmas[open]!.options)[0]! }, rules);
    }
    state = advanceTurn(state, rules);
  }
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    state,
    elapsedMs: 1200,
    speed: 1,
    spans: [{ fromTurn: 0, fromAction: 0, gameVersion: 'prova', dataVersion: dataVersion(content) }],
    reactions: [],
    savedAt: '2026-11-30T20:00:00.000Z',
    ...overrides,
  };
}
