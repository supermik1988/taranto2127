/**
 * La sessione di gioco: collega motore, orologio e salvataggi. Lo stato della città
 * cambia solo con applyAction e advanceTurn. Non usa `window`: i collegamenti con il
 * browser stanno nei componenti.
 */
import type { LoadedContent } from '@taranto2127/content';
import { advanceTurn, applyAction, createInitialState, type Action, type GameState } from '@taranto2127/sim';
import { createClock, hold, release, setSpeed, tick, type Clock, type HoldReason, type Speed } from './clock.js';
import {
  KEYS,
  SAVE_FORMAT,
  SAVE_VERSION,
  dataVersion,
  decodeSave,
  loadSave,
  setAside,
  withCurrentSpan,
  writeSave,
  type CitySave,
  type Decoded,
  type AsideKind,
  type RuleSpan,
} from './save.js';
import { asideKey } from './save.js';

export type Notice = 'save-failed' | 'recovered-previous' | 'damaged-aside' | 'turn-failed';
export type SaveStatus = 'saved' | 'failed' | 'off';

/** Ciò che l'interfaccia mostra. Resta lo stesso oggetto finché non cambia niente. */
export interface SessionView {
  state: GameState;
  clock: Clock;
  notice: Notice | null;
  saveStatus: SaveStatus;
  /** true se la partita è stata ripresa, false se è nuova. */
  resumed: boolean;
  /** true se c'è almeno una partita messa da parte. */
  hasAside: boolean;
  /** Quali partite sono messe da parte. */
  asides: AsideKind[];
}

export interface SessionDeps {
  content: LoadedContent;
  store: Storage | null;
  gameVersion: string;
  now: () => Date;
  newSeed: () => number;
}

/** Ogni quanti millisecondi di gioco l'interfaccia riceve il tempo: non a ogni immagine. */
const CLOCK_STEP_MS = 250;

export class Session {
  private readonly listeners = new Set<() => void>();
  private view: SessionView;

  private state: GameState;
  private clock: Clock = hold(createClock(), 'loading');
  private spans: RuleSpan[] = [];
  private notice: Notice | null = null;
  private saveStatus: SaveStatus = 'saved';
  private resumed = false;
  /** L'ultima velocità diversa dalla pausa: si salva con la partita. */
  private lastSpeed: 1 | 2 = 1;

  /** La copia corrente come l'ha letta o scritta questa scheda: se è diversa, l'ha cambiata un'altra. */
  private lastSeen: string | null = null;
  /** Testo rovinato da mettere da parte prima di poter salvare, o null. */
  private toKeep: string | null = null;

  constructor(private readonly deps: SessionDeps) {
    this.state = this.freshState();
    this.startSpans([]);
    this.openStored();
    this.view = this.buildView();
  }

  // ---------- Per l'interfaccia ----------

  getView(): SessionView {
    return this.view;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  act(action: Action): { ok: true } | { ok: false; reason: string } {
    if (this.suspended()) return { ok: false, reason: 'partita sospesa' };
    try {
      this.state = applyAction(this.state, action, this.deps.content.rules);
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) };
    }
    this.syncHolds();
    this.persist();
    this.publish();
    return { ok: true };
  }

  tick(deltaMs: number): void {
    const before = this.clock;
    const result = tick(before, deltaMs, this.deps.content.pace.secondsPerYear * 1000);
    this.clock = result.clock;
    if (result.yearClosed) {
      try {
        this.state = advanceTurn(this.state, this.deps.content.rules);
        this.syncHolds();
        this.persist();
      } catch {
        // L'anno resta quello di prima, in pausa: riprendendo, si riprova a chiuderlo.
        this.clock = setSpeed(before, 0);
        this.notice = 'turn-failed';
      }
      this.publish();
    } else if (Math.floor(this.clock.elapsedMs / CLOCK_STEP_MS) !== Math.floor(this.view.clock.elapsedMs / CLOCK_STEP_MS)) {
      this.publish();
    }
  }

  setSpeed(speed: Speed): void {
    const remember = speed !== 0 && speed !== this.lastSpeed;
    if (speed !== 0) this.lastSpeed = speed;
    this.changeClock(setSpeed(this.clock, speed));
    // La velocità scelta fa parte della partita: si scrive subito, non solo al salvataggio dopo.
    if (remember) this.persist();
  }

  hold(reason: HoldReason): void {
    this.changeClock(hold(this.clock, reason));
  }

  release(reason: HoldReason): void {
    this.changeClock(release(this.clock, reason));
  }

  dismissNotice(): void {
    this.notice = null;
    this.publish();
  }

  saveNow(): void {
    this.persist();
    this.publish();
  }

  newGame(): void {
    if (this.clock.holds.includes('other-tab')) return;
    if (this.clock.holds.includes('newer-save')) {
      if (!this.putNewerAside()) return;
      this.clock = release(this.clock, 'newer-save');
    } else {
      // Salva la partita in corso, che diventa la copia precedente. Può accorgersi di un'altra scheda.
      this.persist();
      if (this.suspended()) {
        this.publish();
        return;
      }
    }
    this.state = this.freshState();
    this.startSpans([]);
    this.clock = { ...this.clock, elapsedMs: 0 };
    this.resumed = false;
    this.syncHolds();
    this.persist();
    this.publish();
  }

  exportText(): string {
    return `${JSON.stringify(this.buildSave(), null, 2)}\n`;
  }

  importText(text: string): Decoded {
    if (this.suspended()) return { kind: 'damaged', reason: 'partita sospesa' };
    const decoded = decodeSave(text, this.deps.content);
    if (decoded.kind !== 'ok') return decoded;
    this.persist();
    if (this.suspended()) {
      this.publish();
      return { kind: 'damaged', reason: 'partita sospesa' };
    }
    this.adopt(decoded.save);
    this.persist();
    this.publish();
    return decoded;
  }

  /** Le partite messe da parte: quella più nuova del gioco e quella rovinata, se ci sono. */
  asideTexts(): string[] {
    return [this.read(KEYS.asideNewer), this.read(KEYS.aside)].filter((t): t is string => t !== null);
  }

  /** La partita messa da parte di un tipo, o null. */
  asideText(kind: AsideKind): string | null {
    return this.read(asideKey(kind));
  }

  // ---------- Altre schede ----------

  /** Un'altra scheda ha cambiato l'archivio (evento `storage`); key null vuol dire che l'ha svuotato. */
  onStorage(key: string | null): void {
    if (this.deps.store === null || (key !== null && key !== KEYS.current)) return;
    if (this.read(KEYS.current) === this.lastSeen) return;
    this.hold('other-tab');
  }

  /**
   * Riparte dalla partita dell'altra scheda. Se nell'archivio non c'è più una partita
   * leggibile, tiene quella aperta qui: è l'unica rimasta.
   */
  continueHere(): void {
    const { store, content } = this.deps;
    if (store === null || !this.clock.holds.includes('other-tab')) return;
    this.clock = release(release(this.clock, 'other-tab'), 'newer-save');
    const loaded = loadSave(store, content);
    this.lastSeen = this.read(KEYS.current);
    if (loaded.kind === 'ok') {
      this.adopt(loaded.save);
      if (loaded.from === 'previous') this.keepDamaged(this.lastSeen, 'recovered-previous');
      this.saveStatus = this.toKeep === null ? 'saved' : 'off';
    } else if (loaded.kind === 'newer') {
      this.blockForNewer();
    } else {
      if (loaded.kind === 'damaged') this.keepDamaged(this.lastSeen ?? this.read(KEYS.previous), 'damaged-aside');
      this.persist();
    }
    this.publish();
  }

  // ---------- Interno ----------

  private freshState(): GameState {
    return createInitialState(this.deps.newSeed(), this.deps.content.initialContent);
  }

  /**
   * I tratti si aggiornano quando la partita si apre, non al primo salvataggio: così la
   * prima azione dopo un aggiornamento appartiene già alle regole nuove.
   */
  private startSpans(spans: RuleSpan[]): void {
    this.spans = withCurrentSpan(spans, this.state, this.deps.gameVersion, dataVersion(this.deps.content));
  }

  private openStored(): void {
    const { store, content } = this.deps;
    if (store === null) {
      this.saveStatus = 'off';
      this.notice = 'save-failed';
      return;
    }
    const loaded = loadSave(store, content);
    this.lastSeen = this.read(KEYS.current);
    if (loaded.kind === 'ok') {
      this.adopt(loaded.save);
      if (loaded.from === 'previous') this.keepDamaged(this.lastSeen, 'recovered-previous');
    } else if (loaded.kind === 'newer') {
      this.blockForNewer();
    } else {
      if (loaded.kind === 'damaged') this.keepDamaged(this.lastSeen ?? this.read(KEYS.previous), 'damaged-aside');
      this.persist();
    }
  }

  private adopt(save: CitySave): void {
    this.state = save.state;
    this.startSpans(save.spans);
    // Un file modificato, o un anno accorciato da un aggiornamento: si riparte entro l'anno.
    const yearMs = this.deps.content.pace.secondsPerYear * 1000;
    this.clock = { ...this.clock, elapsedMs: Math.min(save.elapsedMs, yearMs - 1) };
    // Solo all'apertura si riparte dalla velocità salvata (il tempo resta fermo fino a «Continua»).
    // Importando un file o con «Continua qui» la velocità di adesso resta, anche se è la pausa.
    if (this.clock.holds.includes('loading')) this.clock = setSpeed(this.clock, save.speed);
    this.lastSpeed = save.speed;
    this.resumed = true;
    this.syncHolds();
  }

  private blockForNewer(): void {
    this.clock = hold(this.clock, 'newer-save');
    this.saveStatus = 'off';
  }

  /** true se questa scheda non può né giocare né salvare. */
  private suspended(): boolean {
    return this.clock.holds.includes('other-tab') || this.clock.holds.includes('newer-save');
  }

  private syncHolds(): void {
    const running = this.state.status === 'running';
    // A partita finita un dilemma non si può più decidere: resta solo la fine.
    this.clock = running && this.state.openDilemmaId !== null ? hold(this.clock, 'dilemma') : release(this.clock, 'dilemma');
    this.clock = running ? release(this.clock, 'ended') : hold(this.clock, 'ended');
  }

  private read(key: string): string | null {
    try {
      return this.deps.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  /** Mette da parte un testo rovinato. Se non riesce, finché non ci riesce non si salva. */
  private keepDamaged(text: string | null, notice: Notice): void {
    const { store } = this.deps;
    this.toKeep = null;
    if (store === null) return;
    if (text === null || setAside(store, text, 'damaged')) {
      this.notice = notice;
      return;
    }
    this.toKeep = text;
    this.saveStatus = 'off';
    this.notice = 'save-failed';
  }

  /** Mette da parte la partita più nuova e libera il suo posto. false se non riesce: allora non cambia niente. */
  private putNewerAside(): boolean {
    const { store, content } = this.deps;
    if (store === null) return false;
    const keys = [KEYS.current, KEYS.previous].filter((key) => {
      const text = this.read(key);
      return text !== null && decodeSave(text, content).kind === 'newer';
    });
    const text = keys[0] === undefined ? null : this.read(keys[0]);
    if (text !== null && !setAside(store, text, 'newer')) return false;
    try {
      for (const key of keys) store.removeItem(key);
    } catch {
      return false;
    }
    this.lastSeen = this.read(KEYS.current);
    return true;
  }

  private buildSave(): CitySave {
    return {
      format: SAVE_FORMAT,
      version: SAVE_VERSION,
      state: this.state,
      elapsedMs: this.clock.elapsedMs,
      speed: this.lastSpeed,
      spans: this.spans,
      reactions: [],
      savedAt: this.deps.now().toISOString(),
    };
  }

  private persist(): void {
    const { store, content } = this.deps;
    if (store === null || this.suspended()) return;
    // L'avviso di un'altra scheda può arrivare tardi: si controlla anche prima di scrivere.
    if (this.read(KEYS.current) !== this.lastSeen) {
      this.clock = hold(this.clock, 'other-tab');
      return;
    }
    if (this.toKeep !== null) {
      if (!setAside(store, this.toKeep, 'damaged')) return;
      this.toKeep = null;
    }
    if (writeSave(store, this.buildSave(), content)) {
      this.lastSeen = this.read(KEYS.current);
      this.saveStatus = 'saved';
      if (this.notice === 'save-failed') this.notice = null;
    } else {
      // L'avviso compare una volta: se il giocatore lo chiude, non torna a ogni tentativo.
      if (this.saveStatus !== 'failed') this.notice = 'save-failed';
      this.saveStatus = 'failed';
    }
  }

  private changeClock(clock: Clock): void {
    if (clock === this.clock) return;
    this.clock = clock;
    this.publish();
  }

  private buildView(): SessionView {
    return {
      state: this.state,
      clock: this.clock,
      notice: this.notice,
      saveStatus: this.saveStatus,
      resumed: this.resumed,
      hasAside: this.asideTexts().length > 0,
      asides: (['newer', 'damaged'] as const).filter((kind) => this.asideText(kind) !== null),
    };
  }

  private publish(): void {
    const next = this.buildView();
    const keys = Object.keys(next) as (keyof SessionView)[];
    const same = (key: keyof SessionView) => (key === 'asides' ? next.asides.join() === this.view.asides.join() : next[key] === this.view[key]);
    if (keys.every(same)) return;
    if (next.asides.join() === this.view.asides.join()) next.asides = this.view.asides;
    this.view = next;
    for (const listener of [...this.listeners]) listener();
  }
}
