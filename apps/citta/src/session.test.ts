/** La sessione: motore, orologio e salvataggi insieme, senza browser. */
import { loadContent, type LoadedContent } from '@taranto2127/content';
import { createInitialState, type GameState } from '@taranto2127/sim';
import { describe, expect, it } from 'vitest';
import { KEYS, SAVE_VERSION, decodeSave, loadSave, type CitySave } from './save.js';
import { Session, type SessionDeps } from './session.js';
import { memoryStorage, sampleSave, type MemoryStorage } from './test-support.js';

const content = loadContent();

function open(store: Storage | null, overrides: Partial<SessionDeps> = {}): Session {
  return new Session({ content, store, gameVersion: 'a', now: () => new Date('2026-12-01T10:00:00Z'), newSeed: () => 7, ...overrides });
}

/** Una sessione pronta a giocare: caricamento finito. */
function play(store: Storage | null, overrides: Partial<SessionDeps> = {}): Session {
  const session = open(store, overrides);
  session.release('loading');
  return session;
}

const text = (save: CitySave): string => JSON.stringify(save);
const holds = (s: Session) => s.getView().clock.holds;
const closeYear = (s: Session) => {
  for (let i = 0; i < 36; i++) s.tick(1000);
};
const saved = (store: Storage): CitySave => {
  const loaded = loadSave(store, content);
  if (loaded.kind !== 'ok') throw new Error(`salvataggio: ${loaded.kind}`);
  return loaded.save;
};

/** Uno stato vero con un dilemma aperto. */
function withDilemma(): CitySave {
  const save = sampleSave(content);
  save.state.openDilemmaId = Object.keys(content.rules.dilemmas)[0]!;
  return save;
}

const convert = (s: Session) => s.act({ kind: 'convert-lot', lotId: s.getView().state.plantLots[1]!.id, path: 'remediation' });

describe('giocare', () => {
  it('parte ferma durante il caricamento', () => {
    const session = open(memoryStorage());
    expect(holds(session)).toEqual(['loading']);
    session.tick(1000);
    expect(session.getView().clock.elapsedMs).toBe(0);
    session.release('loading');
    session.tick(1000);
    expect(session.getView().clock.elapsedMs).toBe(1000);
  });

  it('chiude un anno e salva', () => {
    const store = memoryStorage();
    const session = play(store);
    closeYear(session);
    expect(session.getView().state.turn).toBe(1);
    expect(saved(store).state).toEqual(session.getView().state);
    expect(session.getView().saveStatus).toBe('saved');
  });

  it('salva dopo ogni azione riuscita', () => {
    const store = memoryStorage();
    const session = play(store);
    expect(convert(session)).toEqual({ ok: true });
    expect(saved(store).state.history).toHaveLength(1);
  });

  it('il dilemma ferma e la risposta fa ripartire', () => {
    const save = withDilemma();
    const session = play(memoryStorage({ [KEYS.current]: text(save) }));
    const id = save.state.openDilemmaId!;
    expect(holds(session)).toEqual(['dilemma']);
    const result = session.act({ kind: 'answer-dilemma', dilemmaId: id, optionId: Object.keys(content.rules.dilemmas[id]!.options)[0]! });
    expect(result).toEqual({ ok: true });
    expect(holds(session)).toEqual([]);
  });

  it('una partita finita resta ferma', () => {
    const save = sampleSave(content);
    save.state.status = 'ended-2127';
    const session = play(memoryStorage({ [KEYS.current]: text(save) }));
    expect(holds(session)).toEqual(['ended']);
    session.newGame();
    expect(holds(session)).toEqual([]);
  });

  it('un’azione rifiutata non cambia niente', () => {
    const session = play(memoryStorage());
    const before = session.getView().state;
    expect(session.act({ kind: 'cancel-project', projectId: 'no' })).toMatchObject({ ok: false, reason: expect.stringContaining('no') });
    expect(session.getView().state).toBe(before);
  });

  it('un errore di fine anno non rompe il gioco', () => {
    let broken = false;
    const fragile: LoadedContent = {
      ...content,
      get rules() {
        if (broken) throw new Error('regole rotte');
        return content.rules;
      },
    };
    const session = play(memoryStorage(), { content: fragile });
    const before = session.getView().state;
    broken = true;
    closeYear(session);
    expect(session.getView()).toMatchObject({ notice: 'turn-failed', clock: { speed: 0 } });
    expect(session.getView().state).toBe(before);
    broken = false;
    session.dismissNotice();
    expect(session.getView().notice).toBeNull();
    session.setSpeed(1);
    session.tick(1000);
    expect(session.getView().state.turn).toBe(1);
  });
});

describe('riprendere', () => {
  it('riprende anno e tempo trascorso', () => {
    const store = memoryStorage();
    const first = play(store);
    closeYear(first);
    for (let i = 0; i < 5; i++) first.tick(333);
    first.saveNow();
    const second = open(store);
    expect(second.getView()).toMatchObject({ resumed: true, clock: { elapsedMs: 1665 } });
    expect(second.getView().state).toEqual(first.getView().state);
  });

  it('riprende dall’ultima velocità scelta, anche se era in pausa, e solo dopo «Continua»', () => {
    const store = memoryStorage();
    const first = play(store);
    first.setSpeed(2);
    first.setSpeed(0);
    first.saveNow();
    expect(saved(store).speed).toBe(2);
    const second = open(store);
    expect(second.getView().clock).toMatchObject({ speed: 2, holds: ['loading'] });
  });

  it('una partita nuova tiene la velocità scelta', () => {
    const store = memoryStorage();
    const session = play(store);
    session.setSpeed(2);
    session.newGame();
    expect(session.getView().clock.speed).toBe(2);
    expect(saved(store).speed).toBe(2);
  });

  it('la velocità scelta si salva subito', () => {
    const store = memoryStorage();
    const session = play(store);
    session.setSpeed(2);
    expect(saved(store).speed).toBe(2);
  });

  it('una partita nuova non risulta ripresa', () => {
    expect(open(memoryStorage()).getView().resumed).toBe(false);
  });

  it('dopo un aggiornamento del gioco la partita continua e il tratto comincia dall’apertura', () => {
    const store = memoryStorage();
    const first = play(store, { gameVersion: 'a' });
    closeYear(first);
    const before = first.getView().state;
    const second = play(store, { gameVersion: 'b' });
    expect(second.getView().state).toEqual(before);
    convert(second);
    const { spans, state } = saved(store);
    expect(spans.map((s) => s.gameVersion)).toEqual(['a', 'b']);
    // L'azione appena fatta appartiene già al tratto nuovo.
    expect(spans[1]).toMatchObject({ fromTurn: 1, fromAction: state.history.length - 1 });
  });
});

describe('partite che non si possono aprire', () => {
  const newerText = () => JSON.stringify({ ...sampleSave(content), version: SAVE_VERSION + 1 });

  it('la partita futura resta intatta finché non si sceglie una partita nuova', () => {
    const raw = newerText();
    const store = memoryStorage({ [KEYS.current]: raw });
    const session = play(store);
    expect(holds(session)).toContain('newer-save');
    expect(session.getView().saveStatus).toBe('off');
    session.tick(1000);
    expect(convert(session).ok).toBe(false);
    expect(session.importText(text(sampleSave(content))).kind).not.toBe('ok');
    session.saveNow();
    expect(store.getItem(KEYS.current)).toBe(raw);
    session.newGame();
    expect(session.asideTexts()).toEqual([raw]);
    expect(session.asideText('newer')).toBe(raw);
    expect(session.asideText('damaged')).toBeNull();
    expect(session.getView().asides).toEqual(['newer']);
    expect(holds(session)).toEqual([]);
    expect(session.getView()).toMatchObject({ saveStatus: 'saved', hasAside: true });
    expect(saved(store).state.turn).toBe(0);
  });

  it('vale anche se la partita futura è rimasta solo come copia precedente', () => {
    const raw = newerText();
    const store = memoryStorage({ [KEYS.current]: '{', [KEYS.previous]: raw });
    const session = play(store);
    expect(holds(session)).toContain('newer-save');
    session.newGame();
    expect(session.asideTexts()).toEqual([raw]);
    expect(session.getView().saveStatus).toBe('saved');
  });

  it('se non riesce a mettere da parte la partita futura non fa niente', () => {
    const raw = newerText();
    const store = memoryStorage({ [KEYS.current]: raw });
    const session = play(store);
    store.setItem = () => {
      throw new Error('pieno');
    };
    session.newGame();
    expect(store.getItem(KEYS.current)).toBe(raw);
    expect(holds(session)).toContain('newer-save');
  });

  it('la partita rovinata resta da parte, anche dopo altri salvataggi', () => {
    const store = memoryStorage({ [KEYS.current]: '{rovinata' });
    const session = play(store);
    expect(session.getView()).toMatchObject({ notice: 'damaged-aside', resumed: false, hasAside: true });
    for (let i = 0; i < 3; i++) session.saveNow();
    expect(session.asideTexts()).toEqual(['{rovinata']);
    expect(saved(store).state.turn).toBe(0);
  });

  it('se non riesce a metterla da parte non la sovrascrive e non dice il contrario', () => {
    const store = memoryStorage({ [KEYS.current]: '{rovinata' });
    const set = store.setItem.bind(store);
    let full = true;
    store.setItem = (key, value) => {
      if (full) throw new Error('pieno');
      set(key, value);
    };
    const session = play(store);
    closeYear(session);
    expect(session.getView()).toMatchObject({ notice: 'save-failed', saveStatus: 'off', hasAside: false });
    expect(store.getItem(KEYS.current)).toBe('{rovinata');
    // Appena c'è spazio, prima la mette da parte e poi ricomincia a salvare.
    full = false;
    session.saveNow();
    expect(session.asideTexts()).toEqual(['{rovinata']);
    expect(session.getView()).toMatchObject({ saveStatus: 'saved', hasAside: true });
  });

  it('la copia recuperata conserva quella rovinata', () => {
    const good = sampleSave(content);
    const store = memoryStorage({ [KEYS.current]: '{rovinata', [KEYS.previous]: text(good) });
    const session = play(store);
    expect(session.getView()).toMatchObject({ notice: 'recovered-previous', resumed: true });
    expect(session.getView().state).toEqual(good.state);
    session.saveNow();
    expect(session.asideTexts()).toEqual(['{rovinata']);
  });

  it('una partita rovinata non cancella quella futura messa da parte', () => {
    const raw = newerText();
    const store = memoryStorage({ [KEYS.current]: raw });
    play(store).newGame();
    store.setItem(KEYS.current, '{');
    store.setItem(KEYS.previous, '{');
    const session = play(store);
    expect([...session.asideTexts()].sort()).toEqual([raw, '{'].sort());
  });
});

describe('due schede', () => {
  const other = () => text(sampleSave(content, { elapsedMs: 7777 }));

  it('un’altra scheda ferma questa, e «Continua qui» riparte dalla sua partita', () => {
    const store = memoryStorage();
    const session = play(store);
    const raw = other();
    store.setItem(KEYS.current, raw);
    session.onStorage(KEYS.current);
    expect(holds(session)).toEqual(['other-tab']);
    session.saveNow();
    expect(convert(session).ok).toBe(false);
    session.newGame();
    expect(session.importText(text(sampleSave(content))).kind).not.toBe('ok');
    expect(store.getItem(KEYS.current)).toBe(raw);
    session.continueHere();
    const resumed = sampleSave(content).state;
    expect(session.getView()).toMatchObject({ clock: { elapsedMs: 7777 }, resumed: true });
    expect(session.getView().state).toEqual(resumed);
    // Resta fermo solo per il dilemma della partita ripresa, non più per l'altra scheda.
    expect(resumed.openDilemmaId).not.toBeNull();
    expect(holds(session)).toEqual(['dilemma']);
    session.saveNow();
    expect(session.getView().saveStatus).toBe('saved');
    expect(store.getItem(KEYS.current)).not.toBe(raw);
  });

  it('senza avviso dall’altra scheda non sovrascrive', () => {
    const store = memoryStorage();
    const session = play(store);
    const raw = other();
    store.setItem(KEYS.current, raw);
    session.saveNow();
    expect(store.getItem(KEYS.current)).toBe(raw);
    expect(holds(session)).toEqual(['other-tab']);
  });

  it('una partita nuova o importata non sovrascrive un’altra scheda non ancora vista', () => {
    for (const replace of [(s: Session) => s.newGame(), (s: Session) => void s.importText(text(sampleSave(content)))]) {
      const store = memoryStorage();
      const session = play(store);
      const before = session.getView().state;
      const raw = other();
      store.setItem(KEYS.current, raw);
      replace(session);
      expect(store.getItem(KEYS.current)).toBe(raw);
      expect(session.getView().state).toBe(before);
      expect(holds(session)).toEqual(['other-tab']);
    }
  });

  it('un’altra scheda svuota l’archivio: niente si riscrive da solo, e «Continua qui» tiene la partita aperta', () => {
    const store = memoryStorage();
    const session = play(store);
    closeYear(session);
    store.clear();
    session.onStorage(null);
    expect(holds(session)).toEqual(['other-tab']);
    session.saveNow();
    expect(store.length).toBe(0);
    session.continueHere();
    expect(session.getView().state.turn).toBe(1);
    expect(saved(store).state.turn).toBe(1);
  });

  it('una sessione che salva non si blocca da sola, e le altre chiavi non contano', () => {
    const store = memoryStorage();
    const session = play(store);
    session.saveNow();
    session.onStorage(KEYS.current);
    session.onStorage(KEYS.previous);
    session.onStorage('taranto2127:partita');
    expect(holds(session)).toEqual([]);
  });
});

describe('archivio pieno o assente', () => {
  it('se è pieno si continua a giocare e si riprova', () => {
    const store = memoryStorage();
    const session = play(store);
    const set = store.setItem.bind(store);
    store.setItem = () => {
      throw new Error('pieno');
    };
    closeYear(session);
    expect(session.getView()).toMatchObject({ saveStatus: 'failed', notice: 'save-failed', state: { turn: 1 } });
    session.dismissNotice();
    session.saveNow();
    expect(session.getView().notice, 'l’avviso chiuso non torna a ogni tentativo').toBeNull();
    store.setItem = set;
    session.saveNow();
    expect(session.getView().saveStatus).toBe('saved');
    expect(saved(store).state.turn).toBe(1);
  });

  it('senza archivio si può giocare ed esportare', () => {
    const session = play(null);
    expect(session.getView()).toMatchObject({ saveStatus: 'off', notice: 'save-failed', hasAside: false });
    closeYear(session);
    expect(session.getView().state.turn).toBe(1);
    expect(decodeSave(session.exportText(), content)).toMatchObject({ kind: 'ok', save: { state: { turn: 1 } } });
    expect(session.importText(text(sampleSave(content))).kind).toBe('ok');
    expect(session.getView().state.turn).toBe(3);
  });

  it('se l’archivio non si lascia leggere si gioca lo stesso', () => {
    const store: MemoryStorage = memoryStorage();
    store.getItem = () => {
      throw new Error('vietato');
    };
    const session = play(store);
    closeYear(session);
    expect(session.getView()).toMatchObject({ saveStatus: 'failed', state: { turn: 1 } });
  });
});

describe('importare', () => {
  it('importando una partita la pausa resta, e la sua velocità diventa quella ricordata', () => {
    const store = memoryStorage();
    const session = play(store);
    session.setSpeed(0);
    expect(session.importText(text(sampleSave(content, { speed: 2 }))).kind).toBe('ok');
    expect(session.getView().clock.speed).toBe(0);
    expect(saved(store).speed).toBe(2);
  });

  it('un testo sbagliato non cambia la partita', () => {
    const session = play(memoryStorage());
    const before = session.getView();
    expect(session.importText('{').kind).toBe('damaged');
    expect(session.getView()).toBe(before);
  });

  it('una partita valida la sostituisce, e quella di prima resta come copia precedente', () => {
    const store = memoryStorage();
    const session = play(store);
    closeYear(session);
    session.tick(1000);
    const before = session.getView().state;
    expect(session.importText(text(sampleSave(content))).kind).toBe('ok');
    expect(session.getView()).toMatchObject({ clock: { elapsedMs: 1200 }, resumed: true });
    expect(saved(store).state.turn).toBe(3);
    const previous = decodeSave(store.getItem(KEYS.previous)!, content);
    expect(previous).toMatchObject({ kind: 'ok', save: { elapsedMs: 1000 } });
    if (previous.kind === 'ok') expect(previous.save.state).toEqual(before);
  });
});

describe('interfaccia', () => {
  it('senza cambi la vista è lo stesso oggetto', () => {
    const session = play(memoryStorage());
    expect(session.getView()).toBe(session.getView());
    const view = session.getView();
    session.setSpeed(1);
    session.release('menu');
    expect(session.getView()).toBe(view);
  });

  it('il tempo si comunica al massimo quattro volte al secondo, ma non se ne perde', () => {
    const store = memoryStorage();
    const session = play(store);
    let updates = 0;
    const stop = session.subscribe(() => updates++);
    for (let i = 0; i < 100; i++) session.tick(10);
    expect(updates).toBe(4);
    expect(session.getView().clock.elapsedMs).toBe(1000);
    stop();
    session.tick(1000);
    expect(updates).toBe(4);
    session.tick(10);
    session.saveNow();
    expect(saved(store).elapsedMs).toBe(2010);
  });

  it('la partita nuova usa il seme ricevuto', () => {
    const state: GameState = open(memoryStorage(), { newSeed: () => 42 }).getView().state;
    expect(state).toEqual(createInitialState(42, content.initialContent));
  });
});

describe('una scheda vecchia durante un aggiornamento', () => {
  const newerContentText = () => {
    const save = sampleSave(content, { spans: [{ fromTurn: 0, fromAction: 0, gameVersion: 'nuova', dataVersion: 'ffffffff' }] });
    save.state.openDilemmaId = 'dilemma-nuovo';
    save.state.turn = 9;
    return JSON.stringify(save);
  };

  it('aprendo, la partita dei contenuti nuovi resta intatta e la scheda chiede di ricaricare', () => {
    const raw = newerContentText();
    const store = memoryStorage({ [KEYS.current]: raw, [KEYS.previous]: JSON.stringify(sampleSave(content)) });
    const session = play(store);
    expect(holds(session)).toContain('newer-save');
    closeYear(session);
    session.saveNow();
    expect(store.getItem(KEYS.current)).toBe(raw);
  });

  it('«Continua qui» non scrive una partita vecchia sopra quella dei contenuti nuovi', () => {
    const store = memoryStorage();
    const session = play(store);
    store.setItem(KEYS.previous, JSON.stringify(sampleSave(content)));
    const raw = newerContentText();
    store.setItem(KEYS.current, raw);
    session.onStorage(KEYS.current);
    session.continueHere();
    expect(holds(session)).toContain('newer-save');
    session.saveNow();
    expect(store.getItem(KEYS.current)).toBe(raw);
  });
});

describe('tempo trascorso fuori misura', () => {
  it('una partita con più di un anno già trascorso non fa correre gli anni', () => {
    const store = memoryStorage({ [KEYS.current]: JSON.stringify(sampleSave(content, { elapsedMs: 1e9 })) });
    const session = play(store);
    const start = session.getView().state.turn;
    for (let i = 0; i < 20; i++) session.tick(16);
    expect(session.getView().state.turn - start).toBeLessThanOrEqual(1);
    expect(session.getView().clock.elapsedMs).toBeLessThan(content.pace.secondsPerYear * 1000);
  });
});
