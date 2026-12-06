/**
 * Salvataggi: si rileggono identici, resistono agli aggiornamenti e ai file rovinati,
 * e non perdono mai i progressi fatti con una versione più nuova.
 */
import { readFileSync } from 'node:fs';
import { loadContent } from '@taranto2127/content';
import { advanceTurn, type GameState } from '@taranto2127/sim';
import { describe, expect, it } from 'vitest';
import {
  KEYS,
  MIGRATIONS,
  SAVE_VERSION,
  dataVersion,
  decodeSave,
  loadSave,
  setAside,
  withCurrentSpan,
  writeSave,
  type Migration,
} from './save.js';
import { memoryStorage, sampleSave } from './test-support.js';

const content = loadContent();
const sample = (overrides = {}) => sampleSave(content, overrides);
const text = (save: unknown): string => JSON.stringify(save);
const decode = (save: unknown) => decodeSave(text(save), content);
const readFixture = (name: string): string => readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8');

describe('scrivere e rileggere', () => {
  it('rilegge la stessa partita, e dopo la rilettura l’anno seguente è lo stesso', () => {
    const store = memoryStorage();
    const save = sample();
    expect(writeSave(store, save, content)).toBe(true);
    const loaded = loadSave(store, content);
    expect(loaded).toEqual({ kind: 'ok', save, from: 'current' });
    if (loaded.kind !== 'ok') throw new Error('non caricata');
    const next = (s: GameState) => advanceTurn({ ...s, openDilemmaId: null }, content.rules);
    expect(next(loaded.save.state)).toEqual(next(save.state));
  });

  it('senza partite non trova niente', () => {
    expect(loadSave(memoryStorage(), content)).toEqual({ kind: 'none' });
  });

  it('apre anche una partita finita', () => {
    const save = sample();
    save.state.status = 'ended-bankrupt';
    expect(decode(save).kind).toBe('ok');
  });

  it('se l’archivio rifiuta la scrittura restituisce false', () => {
    const store = memoryStorage();
    store.setItem = () => {
      throw new Error('pieno');
    };
    expect(writeSave(store, sample(), content)).toBe(false);
    expect(setAside(store, 'x', 'damaged')).toBe(false);
  });

  it('se non riesce ad aggiornare la copia precedente salva comunque quella nuova', () => {
    const store = memoryStorage();
    writeSave(store, sample(), content);
    const set = store.setItem.bind(store);
    store.setItem = (key, value) => {
      if (key === KEYS.previous) throw new Error('pieno');
      set(key, value);
    };
    expect(writeSave(store, sample({ elapsedMs: 900 }), content)).toBe(true);
    expect(loadSave(store, content)).toMatchObject({ kind: 'ok', save: { elapsedMs: 900 }, from: 'current' });
  });

  it('se l’archivio non si può leggere non lancia errori', () => {
    const store = memoryStorage();
    store.getItem = () => {
      throw new Error('vietato');
    };
    expect(loadSave(store, content)).toEqual({ kind: 'none' });
    expect(writeSave(store, sample(), content)).toBe(false);
  });
});

describe('copia precedente', () => {
  it('se la copia corrente è troncata usa la precedente', () => {
    const store = memoryStorage();
    const first = sample();
    writeSave(store, first, content);
    writeSave(store, sample({ elapsedMs: 900 }), content);
    store.setItem(KEYS.current, '{"format":"tar');
    expect(loadSave(store, content)).toEqual({ kind: 'ok', save: first, from: 'previous' });
  });

  it('se la copia corrente manca usa la precedente', () => {
    const store = memoryStorage({ [KEYS.previous]: text(sample()) });
    expect(loadSave(store, content)).toMatchObject({ kind: 'ok', from: 'previous' });
  });

  it('una copia rovinata non sostituisce quella precedente valida', () => {
    const good = text(sample());
    const store = memoryStorage({ [KEYS.current]: '{', [KEYS.previous]: good });
    expect(writeSave(store, sample({ elapsedMs: 900 }), content)).toBe(true);
    expect(store.getItem(KEYS.previous)).toBe(good);
  });

  it('se sono rovinate entrambe lo dice', () => {
    expect(loadSave(memoryStorage({ [KEYS.current]: '{', [KEYS.previous]: 'null' }), content)).toEqual({ kind: 'damaged' });
    expect(loadSave(memoryStorage({ [KEYS.current]: '{' }), content)).toEqual({ kind: 'damaged' });
  });
});

describe('partita di una versione futura', () => {
  const newer = () => text({ ...sample(), version: SAVE_VERSION + 1 });

  it('non si apre e non si sovrascrive', () => {
    const raw = newer();
    const previous = text(sample());
    const store = memoryStorage({ [KEYS.current]: raw, [KEYS.previous]: previous });
    expect(loadSave(store, content)).toEqual({ kind: 'newer', version: SAVE_VERSION + 1 });
    expect(writeSave(store, sample(), content)).toBe(false);
    expect(store.getItem(KEYS.current)).toBe(raw);
    expect(store.getItem(KEYS.previous)).toBe(previous);
  });

  it('resta protetta anche se è rimasta solo come copia precedente', () => {
    const currents: Record<string, string>[] = [{}, { [KEYS.current]: '{' }];
    for (const current of currents) {
      const raw = newer();
      const store = memoryStorage({ ...current, [KEYS.previous]: raw });
      expect(loadSave(store, content)).toEqual({ kind: 'newer', version: SAVE_VERSION + 1 });
      expect(writeSave(store, sample(), content)).toBe(false);
      expect(store.getItem(KEYS.previous)).toBe(raw);
    }
  });

  it('si riconosce anche se la sua forma è diversa dalla nostra', () => {
    expect(decode({ format: 'taranto2127-citta', version: 99, altro: true })).toEqual({ kind: 'newer', version: 99 });
  });
});

describe('conversioni', () => {
  it('si applicano in ordine, una volta ciascuna', () => {
    const calls: number[] = [];
    const step =
      (n: number): Migration =>
      (old) => {
        calls.push(n);
        return old;
      };
    const result = decodeSave(text(sample({ version: 1 })), content, { version: 3, migrations: { 1: step(1), 2: step(2) } });
    expect(calls).toEqual([1, 2]);
    expect(result).toMatchObject({ kind: 'ok', save: { version: 3 } });
  });

  it('una conversione che manca o fallisce dà una partita rovinata, non un errore', () => {
    expect(decodeSave(text(sample({ version: 1 })), content, { version: 2, migrations: {} }).kind).toBe('damaged');
    const broken: Migration = () => {
      throw new Error('rotta');
    };
    expect(decodeSave(text(sample({ version: 1 })), content, { version: 2, migrations: { 1: broken } }).kind).toBe('damaged');
  });

  it('converte la partita della versione 1: velocità normale, stato e tempo identici', () => {
    const before = JSON.parse(readFixture('partita-v1.json'));
    const result = decodeSave(readFixture('partita-v1.json'), content);
    expect(result).toMatchObject({ kind: 'ok', save: { version: 2, speed: 1, elapsedMs: before.elapsedMs } });
    if (result.kind === 'ok') expect(result.save.state).toEqual(before.state);
  });

  it('rifiuta una velocità non valida', () => {
    for (const speed of [0, 3, '2', null, undefined]) expect(decode({ ...sample(), speed }).kind, String(speed)).toBe('damaged');
  });

  it('c’è una conversione per ogni versione pubblicata, e ogni partita di prova si apre', () => {
    for (let v = 1; v < SAVE_VERSION; v++) expect(MIGRATIONS[v], `conversione ${v}`).toBeTypeOf('function');
    for (let v = 1; v <= SAVE_VERSION; v++) expect(decodeSave(readFixture(`partita-v${v}.json`), content), `versione ${v}`).toMatchObject({ kind: 'ok' });
  });
});

describe('partite rovinate', () => {
  it.each<[string, () => unknown]>([
    ['stato assente', () => ({ ...sample(), state: undefined })],
    [
      'quartiere assente',
      () => {
        const s = sample();
        delete (s.state.districts as Partial<GameState['districts']>).tamburi;
        return s;
      },
    ],
    [
      'lavoro assente',
      () => {
        const s = sample();
        delete (s.state as Partial<GameState>).labor;
        return s;
      },
    ],
    [
      'progetti assenti',
      () => {
        const s = sample();
        delete (s.state as Partial<GameState>).projects;
        return s;
      },
    ],
    [
      'un numero diventato testo',
      () => {
        const s = sample();
        (s.state.economy.funds as Record<string, unknown>)['own'] = '100';
        return s;
      },
    ],
    [
      'anno a metà',
      () => {
        const s = sample();
        s.state.turn = 2.5;
        return s;
      },
    ],
    [
      'stato della partita sconosciuto',
      () => {
        const s = sample();
        (s.state as unknown as { status: string }).status = 'in-pausa';
        return s;
      },
    ],
    ['tempo negativo', () => ({ ...sample(), elapsedMs: -1 })],
    ['tempo assente', () => ({ ...sample(), elapsedMs: null })],
    ['nessun tratto', () => ({ ...sample(), spans: [] })],
    ['tratto senza versione dei dati', () => ({ ...sample(), spans: [{ fromTurn: 0, fromAction: 0, gameVersion: 'a' }] })],
    ['reazioni assenti', () => ({ ...sample(), reactions: undefined })],
    ['data non valida', () => ({ ...sample(), savedAt: 'ieri' })],
    [
      'dilemma che non esiste più',
      () => {
        const s = sample();
        s.state.openDilemmaId = 'tolto';
        return s;
      },
    ],
    [
      'dilemma con il nome di una proprietà di ogni oggetto',
      () => {
        const s = sample();
        s.state.openDilemmaId = 'toString';
        return s;
      },
    ],
    [
      'politica che non esiste più',
      () => {
        const s = sample();
        s.state.activePolicies = ['tolta'];
        s.state.policySince = { tolta: 0 };
        return s;
      },
    ],
    [
      'lotto che non esiste più',
      () => {
        const s = sample();
        s.state.plantLots[0]!.id = 'tolto';
        return s;
      },
    ],
    [
      'progetto che non esiste più, anche se annullato',
      () => {
        const s = sample();
        s.state.projects = [{ ...s.state.projects[0]!, definitionId: 'tolto', phase: 'cancelled' }];
        return s;
      },
    ],
    ['versione zero', () => ({ ...sample(), version: 0 })],
    ['versione non intera', () => ({ ...sample(), version: 1.5 })],
    ['formato del gioco attuale', () => ({ formato: 'taranto2127-partita', versione: 1, seme: 1, turno: 0, storia: [] })],
    ['null', () => null],
    ['una lista', () => []],
  ])('riconosce: %s', (_name, make) => {
    expect(decode(make()).kind).toBe('damaged');
  });

  it('la partita di prova, senza modifiche, è valida', () => {
    expect(decode(sample()).kind).toBe('ok');
  });
});

describe('tratti di regole', () => {
  it('ne aggiunge uno solo quando cambiano versione o dati', () => {
    const { state } = sample();
    const one = withCurrentSpan([], state, 'a', 'x');
    expect(one).toEqual([{ fromTurn: 3, fromAction: state.history.length, gameVersion: 'a', dataVersion: 'x' }]);
    expect(withCurrentSpan(one, state, 'a', 'x')).toEqual(one);
    expect(withCurrentSpan(one, state, 'a', 'y')).toHaveLength(2);
    expect(withCurrentSpan(one, state, 'b', 'x').at(-1)).toEqual({ fromTurn: 3, fromAction: state.history.length, gameVersion: 'b', dataVersion: 'x' });
    expect(one).toHaveLength(1);
  });

  it('l’impronta dei dati cambia con le regole, i dati iniziali e il ritmo', () => {
    const base = dataVersion(content);
    expect(base).toMatch(/^[0-9a-f]{8}$/);
    expect(dataVersion({ ...content, pace: { secondsPerYear: 30 } })).not.toBe(base);
    expect(dataVersion({ ...content, rules: { ...content.rules, dilemmaArrivalProbability: 0.99 } })).not.toBe(base);
    expect(dataVersion({ ...content, texts: { ...content.texts, projects: {} } })).toBe(base);
  });
});

describe('partita di una versione più nuova dei contenuti', () => {
  /** Una partita salvata da un gioco con dati diversi dai nostri, che usa un dilemma che noi non conosciamo. */
  const fromNewerContent = (dataVersion = 'ffffffff') => {
    const save = sample({ spans: [{ fromTurn: 0, fromAction: 0, gameVersion: 'nuova', dataVersion }] });
    save.state.openDilemmaId = 'dilemma-nuovo';
    return save;
  };

  it('se usa contenuti che non conosciamo ed è fatta con dati diversi, è più nuova, non rovinata', () => {
    expect(decode(fromNewerContent())).toEqual({ kind: 'newer', version: SAVE_VERSION });
  });

  it('con i nostri stessi dati, un contenuto sconosciuto vuol dire file rovinato', () => {
    expect(decode(fromNewerContent(dataVersion(content))).kind).toBe('damaged');
  });

  it('non si apre la copia precedente al suo posto e non si scrive sopra', () => {
    const raw = text(fromNewerContent());
    const previous = text(sample());
    const store = memoryStorage({ [KEYS.current]: raw, [KEYS.previous]: previous });
    expect(loadSave(store, content)).toEqual({ kind: 'newer', version: SAVE_VERSION });
    expect(writeSave(store, sample({ elapsedMs: 5 }), content)).toBe(false);
    expect(store.getItem(KEYS.current)).toBe(raw);
  });
});
