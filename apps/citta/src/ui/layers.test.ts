/** Finestre a pila, tocco che non passa attraverso, tasto Indietro che non esce dal gioco. */
import { describe, expect, it } from 'vitest';
import { BackGuard } from './back-guard.js';
import { acceptsTap, closeTop, isModal, openLayer, requiredLayer, type Layer } from './layers.js';

const L = (id: string, dismissible = true, openedAt = 0): Layer => ({ id, dismissible, openedAt });

describe('pila di finestre', () => {
  it('chiude solo la finestra in cima', () => {
    expect(closeTop([L('menu'), L('conferma')]).map((l) => l.id)).toEqual(['menu']);
  });

  it('non chiude una finestra obbligatoria', () => {
    expect(closeTop([L('dilemma', false)])).toHaveLength(1);
    expect(closeTop([])).toEqual([]);
  });

  it('non apre due volte la stessa finestra', () => {
    expect(openLayer([L('menu')], L('menu', true, 99))).toEqual([L('menu')]);
    expect(openLayer([L('menu')], L('conferma')).map((l) => l.id)).toEqual(['menu', 'conferma']);
  });

  it('ignora i tocchi per 450 ms', () => {
    expect(acceptsTap(L('menu', true, 1000), 1449)).toBe(false);
    expect(acceptsTap(L('menu', true, 1000), 1450)).toBe(true);
  });

  it('mostra prima ciò che protegge la partita, poi la fine, poi il dilemma', () => {
    expect(requiredLayer(['dilemma', 'ended', 'other-tab', 'newer-save'])).toBe('newer-save');
    expect(requiredLayer(['dilemma', 'other-tab'])).toBe('other-tab');
    expect(requiredLayer(['dilemma', 'ended'])).toBe('ended');
    expect(requiredLayer(['menu', 'dilemma'])).toBe('dilemma');
    expect(requiredLayer(['loading', 'portrait', 'hidden', 'menu'])).toBeNull();
  });
});

/** Una cronologia del browser finta: come quella vera, back() ha effetto più tardi. */
function fakeHistory() {
  const log: string[] = [];
  return { log, pushState: () => void log.push('push'), back: () => void log.push('back') };
}

describe('tasto Indietro', () => {
  it('con una finestra aperta Indietro la chiude; senza, esce come sempre', () => {
    const history = fakeHistory();
    const guard = new BackGuard(history);
    expect(guard.popped()).toBe(false);
    guard.sync(true);
    guard.sync(true);
    expect(history.log).toEqual(['push']);
    expect(guard.popped()).toBe(true);
  });

  it('se la finestra si chiude in altro modo, la voce aggiunta si consuma', () => {
    const history = fakeHistory();
    const guard = new BackGuard(history);
    guard.sync(true);
    guard.sync(false);
    expect(history.log).toEqual(['push', 'back']);
    expect(guard.popped(), 'è il nostro ritorno, non quello del giocatore').toBe(false);
    guard.sync(false);
    expect(history.log).toEqual(['push', 'back']);
  });

  it('dopo Indietro, se resta una finestra, la protezione si riattiva', () => {
    const history = fakeHistory();
    const guard = new BackGuard(history);
    guard.sync(true);
    expect(guard.popped()).toBe(true);
    guard.sync(true);
    expect(history.log).toEqual(['push', 'push']);
    expect(guard.popped()).toBe(true);
  });

  it('chiudere e riaprire in fretta non toglie la protezione', () => {
    const history = fakeHistory();
    const guard = new BackGuard(history);
    guard.sync(true);
    guard.sync(false);
    guard.sync(true); // il ritorno non è ancora avvenuto: aggiungere ora una voce la farebbe cancellare
    expect(history.log).toEqual(['push', 'back']);
    expect(guard.popped()).toBe(false);
    expect(history.log).toEqual(['push', 'back', 'push']);
    expect(guard.popped()).toBe(true);
  });
});

describe('finestre che non bloccano', () => {
  it('la pagina sotto resta usabile solo se tutte le finestre aperte lo permettono', () => {
    expect(isModal([])).toBe(false);
    expect(isModal([{ ...L('place'), modal: false }])).toBe(false);
    expect(isModal([L('menu')])).toBe(true);
    expect(isModal([L('dilemma', false), { ...L('place'), modal: false }])).toBe(true);
  });
});
