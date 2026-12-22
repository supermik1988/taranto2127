/** I collegamenti tra la sessione e il browser, con una finestra finta. */
import { loadContent } from '@taranto2127/content';
import { describe, expect, it } from 'vitest';
import { KEYS, loadSave } from '../save.js';
import { Session } from '../session.js';
import { memoryStorage } from '../test-support.js';
import { bindBrowser, type BrowserWindow } from './browser.js';

const content = loadContent();

class FakeMedia extends EventTarget {
  matches = false;
  set(matches: boolean): void {
    this.matches = matches;
    this.dispatchEvent(new Event('change'));
  }
}

function setup() {
  const store = memoryStorage();
  const session = new Session({ content, store, gameVersion: 'a', now: () => new Date('2026-12-01T10:00:00Z'), newSeed: () => 7 });
  session.release('loading');
  const portrait = new FakeMedia();
  const coarse = new FakeMedia();
  const frames: FrameRequestCallback[] = [];
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
  const win = Object.assign(new EventTarget(), {
    document,
    matchMedia: (query: string) => (query.includes('portrait') ? portrait : coarse),
    requestAnimationFrame: (f: FrameRequestCallback) => frames.push(f),
    cancelAnimationFrame: () => void frames.splice(0),
  });
  const unbind = bindBrowser(session, win as unknown as BrowserWindow);
  const frame = (now: number) => frames.splice(0).forEach((f) => f(now));
  const hide = (hidden: boolean) => {
    document.visibilityState = hidden ? 'hidden' : 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return { store, session, portrait, coarse, frames, frame, win, hide, unbind };
}

const holds = (s: Session) => s.getView().clock.holds;

describe('collegamenti con il browser', () => {
  it('ogni immagine fa avanzare il tempo, dalla seconda in poi', () => {
    const { session, frame } = setup();
    frame(50_000);
    expect(session.getView().clock.elapsedMs).toBe(0);
    frame(50_500);
    frame(51_000);
    expect(session.getView().clock.elapsedMs).toBe(1000);
  });

  it('il tempo passato in secondo piano non è gioco, nemmeno il primo istante al ritorno', () => {
    const { session, frame, hide } = setup();
    frame(1000);
    frame(1100);
    hide(true);
    hide(false);
    frame(61_000);
    expect(session.getView().clock.elapsedMs).toBe(100);
    frame(61_500);
    expect(session.getView().clock.elapsedMs).toBe(600);
  });

  it('in verticale si ferma solo dove si gioca con il dito', () => {
    const { session, portrait, coarse } = setup();
    portrait.set(true);
    expect(holds(session)).toEqual([]);
    coarse.set(true);
    expect(holds(session)).toEqual(['portrait']);
    portrait.set(false);
    expect(holds(session)).toEqual([]);
  });

  it('in secondo piano si ferma e salva, e al ritorno riparte', () => {
    const { session, store, frame, hide } = setup();
    frame(0);
    frame(900);
    hide(true);
    expect(holds(session)).toEqual(['hidden']);
    expect(loadSave(store, content)).toMatchObject({ kind: 'ok', save: { elapsedMs: 900 } });
    hide(false);
    expect(holds(session)).toEqual([]);
  });

  it('salva anche quando la pagina si chiude', () => {
    const { store, frame, win } = setup();
    frame(0);
    frame(700);
    win.dispatchEvent(new Event('pagehide'));
    expect(loadSave(store, content)).toMatchObject({ kind: 'ok', save: { elapsedMs: 700 } });
  });

  it('si accorge di un’altra scheda', () => {
    const { session, store, win } = setup();
    store.setItem(KEYS.current, '{}');
    win.dispatchEvent(Object.assign(new Event('storage'), { key: KEYS.current }));
    expect(holds(session)).toEqual(['other-tab']);
  });

  it('quando si scollega non resta attivo niente', () => {
    const { session, store, portrait, coarse, frames, win, hide, unbind } = setup();
    unbind();
    expect(frames).toEqual([]);
    coarse.set(true);
    portrait.set(true);
    hide(true);
    store.setItem(KEYS.current, '{}');
    win.dispatchEvent(Object.assign(new Event('storage'), { key: KEYS.current }));
    expect(holds(session)).toEqual([]);
  });
});
