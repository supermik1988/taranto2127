# Tappa 1 — Fondamenta del nuovo gioco — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una prima versione di `apps/citta` che Michele apre sul telefono in orizzontale: si carica con una barra vera, mostra la mappa di oggi a tutto schermo, fa scorrere gli anni, salva da sola e riprende anche dopo un aggiornamento del gioco.

**Architecture:** la mappa 3D esce da `apps/game` ed entra in un pacchetto comune, usato dai due giochi. In `apps/citta` orologio e salvataggi sono moduli puri e provabili senza browser. Una `Session` li collega al motore, e React mostra soltanto il suo stato. L'anteprima si pubblica in `/anteprima/`, accanto al gioco attuale.

**Tech Stack:** TypeScript 5.9, React 18.3.1, three.js 0.169.0, Vite 5, Vitest 3, playwright-core con Edge. Nessuna dipendenza nuova.

**Spec:** `docs/superpowers/specs/2026-11-30-nuovo-gioco-design.md`, sezioni 3 (tempo), 4, 5 (limiti), 8, 9 e 11.

**Chi lavora:** l'architetto scrive tutta la tappa (D29, «scheletro»), sul ramo `tappa1/fondamenta`. Alla fine un agente indipendente con il modello **Fable** rivede l'intero ramo. L'esecutore resta fermo. Si unisce solo con il sì di Michele.

## Global Constraints

- Telefono **solo in orizzontale**, da **640 × 300 px**. In verticale appare «Gira il telefono», la partita va in pausa e non si perde niente.
- Un anno dura **36 secondi**; il valore sta nei dati. Comandi: pausa, normale, doppia velocità.
- L'orologio si ferma durante dilemmi e menu, in verticale e quando la pagina non è visibile.
- I comandi coprono al massimo il **25%** dello schermo a 640 × 300. Zone toccabili di almeno **44 × 44 px**, testi di almeno **14 px**, contrasto almeno **4,5:1**. Il colore non è mai l'unico segnale.
- Il tocco che apre una finestra non preme i pulsanti al suo interno: blocco di **450 ms**.
- Le finestre sono una pila: si chiudono con X, tocco fuori, Esc e tasto Indietro. Fanno eccezione il dilemma e il finale, che richiedono una scelta.
- Limiti sul telefono di Michele: almeno **30 fotogrammi al secondo** durante lo spostamento, prima schermata utilizzabile entro **10 secondi** su 4G, al massimo **15 MB** al primo avvio. Alla fine della tappa si confermano o si correggono.
- Mai una pagina bianca. Browser minimi: quelli di oggi (`apps/game/src/bersaglio.ts`).
- Solo `packages/sim` modifica lo stato. Niente `Math.random()` o `Date.now()` in `sim` e `agents`. `state.ts` e le regole del motore **non cambiano** in questa tappa.
- Le partite del gioco attuale non si toccano. Le chiavi nuove iniziano con `taranto2127-citta:`. Non iniziano con `taranto2127:`, perché «Riparti da zero» del gioco attuale cancella tutte quelle chiavi e i due giochi condividono lo stesso archivio del browser.
- `VERSIONE_DATI` di `apps/game` non deve cambiare, altrimenti le partite online diventano illeggibili. Valore da confrontare: quello calcolato su `main` a `1fe72fb`.
- In `apps/game` cambiano solo gli import verso i pacchetti comuni: nessuna differenza per chi gioca.
- Nomi nel codice nuovo in inglese; testi e documenti in italiano. I testi visibili stanno in `apps/citta/src/texts.ts` e li approva Michele. Nessuna raccolta di dati, nessuna richiesta a server esterni.
- `pnpm test` resta sotto il minuto. Comandi con `corepack pnpm …`. Ogni server acceso per le prove si chiude sempre, anche se la prova fallisce.

## Review Focus

1. **Partita di una versione futura** (per esempio una pagina vecchia ancora aperta o in memoria): non si apre, non si sovrascrive e un messaggio spiega perché → Task 4 e 5.
2. **Due schede aperte sulla stessa partita:** quella rimasta indietro si ferma e non salva sopra l'altra → Task 5.
3. **Telefono bloccato o scheda in secondo piano per ore:** alla riapertura non passano anni di colpo → Task 3.
4. **Contenuto tolto o rinominato in un aggiornamento**, mentre una partita salvata lo usa ancora: gli identificativi pubblicati restano; se uno manca, la partita si mette da parte senza bloccare il gioco → Task 4.
5. **Archivio del browser pieno o vietato** (navigazione privata): si gioca lo stesso, un avviso dice che la partita non si salva e la si può esportare → Task 5.

## File Structure

| File | Responsabilità |
| --- | --- |
| `packages/city-map/src/iso/*` | scena 3D, spostata da `apps/game/src/iso/` |
| `packages/city-map/src/{data,looks}.ts` | dati geografici e aspetto dei lotti, spostati da `apps/game/src/plastico/` |
| `packages/city-map/src/{indicator,free-area}.ts` | colori degli indicatori e area libera dai comandi, estratti da `map.tsx` e `Plastico.tsx` |
| `packages/web-compat/src/{compat,targets}.ts` | sostituti per i browser più vecchi ed elenco dei browser, usati da entrambi i giochi |
| `packages/content/data/ritmo.json` con schema | durata dell'anno |
| `packages/content/data/pubblicati.json` con schema | identificativi pubblicati, che non si possono togliere |
| `apps/citta/src/clock.ts` | orologio, puro |
| `apps/citta/src/save.ts` | formato, conversioni, lettura e scrittura, senza React |
| `apps/citta/src/session.ts` | collega motore, orologio e salvataggi |
| `apps/citta/src/texts.ts` | tutti i testi visibili |
| `apps/citta/src/boot.tsx` | protezione dalla pagina bianca |
| `apps/citta/src/ui/*` | schermate React, una per file |
| `apps/citta/scripts/{verifica,immagini}.ts` | prove nel browser; immagine di caricamento e icone |

---

### Task 1: Pacchetti comuni, senza cambiare il gioco attuale

**Files:**
- Create: `packages/city-map/{package.json,tsconfig.json}`, `packages/web-compat/{package.json,tsconfig.json}`, `packages/city-map/src/{indicator,free-area}.ts`
- Move (`git mv`): `apps/game/src/iso/*` → `packages/city-map/src/iso/`; `apps/game/src/plastico/{data,looks}.ts` → `packages/city-map/src/`; `apps/game/src/compat.ts` → `packages/web-compat/src/compat.ts`; `apps/game/src/bersaglio.ts` → `packages/web-compat/src/targets.ts`
- Modify: gli import in `apps/game/{src,scripts,vite.config.ts}`; `package.json` e `tsconfig.json` della radice; i percorsi in `docs/grafica-elementi.json`, `docs/GRAFICA.md`, `docs/FONTI.md`
- Test: le prove di `iso/` si spostano con il codice. `plastico.test.ts`, che usa `layout.ts`, e `avvio.test.ts` restano in `apps/game`. Nuova: `packages/city-map/src/free-area.test.ts`

**Interfaces:**
- Produces, con sottopercorsi nel campo `exports` (`"./*": "./src/*.ts"`), così three.js resta caricato a parte:
  - `@taranto2127/city-map/iso/scena`: `createCitta(options: CittaOptions): CittaApi`. `CittaOptions` guadagna `simulateFailure?: boolean`, che sostituisce la lettura di `guastoDiProva()`;
  - `@taranto2127/city-map/iso/livelli`: `Livello`, `Scelta`, `percentile95(tempi)`;
  - `@taranto2127/city-map/iso/vita`: `vitaDaStato(state: GameState): StatoVita`;
  - `@taranto2127/city-map/looks`: `lotLook(state: GameState, lotId: string): LotLook`;
  - `@taranto2127/city-map/data`: `geo`, con l'attribuzione da mostrare;
  - `@taranto2127/city-map/indicator`: `MapIndicator`, `indicatorColor(value: number, indicator: MapIndicator): string`;
  - `@taranto2127/city-map/free-area`: `freeAreaFrom(canvas: RectLike, controls: RectLike[]): Area`, con `RectLike = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>`. È l'attuale `areaLiberaDa`, senza cambi di comportamento;
  - `@taranto2127/web-compat/compat` (da importare per primo) e `@taranto2127/web-compat/targets` (`BERSAGLIO`, `RECENTI`, `SOSTITUITE`).

- [ ] **Step 1: Annota i valori di partenza** da una costruzione di `main`: numero di prove, `VERSIONE_DATI` e peso dei due file JavaScript (604,94 kB e 1.366,20 kB).
- [ ] **Step 2: Scrivi `free-area.test.ts`** e verifica che fallisca perché il modulo manca:

```ts
const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
it('toglie la barra in alto e la colonna a destra', () => {
  expect(freeAreaFrom(rect(0, 0, 640, 300), [rect(0, 0, 640, 44), rect(590, 44, 640, 300)])).toEqual({ left: 0, top: 44, right: 590, bottom: 300 });
});
it('ignora un comando fuori dalla mappa', () => {
  expect(freeAreaFrom(rect(0, 0, 640, 300), [rect(700, 0, 760, 60)])).toEqual({ left: 0, top: 0, right: 640, bottom: 300 });
});
```

- [ ] **Step 3: Sposta i file e sciogli i tre legami con `apps/game`.** (a) `vita.ts` e `vita.test.ts` usano `createInitialState`, `applyAction` e `advanceTurn` di `sim`, con `loadContent()`. (b) `looks.ts` usa `indicator.ts`; `map.tsx` riesporta da lì `MapIndicator` e `indicatorColor`. (c) `Plastico.tsx` passa `simulateFailure: guastoDiProva() === 'citta'`. I componenti React non si spostano.
- [ ] **Step 4: Aggiorna il controllo dei tipi.** I due pacchetti usano le librerie DOM. Escludili dal `tsconfig.json` della radice, dai loro un `tsconfig.json` proprio e aggiungili allo script `typecheck`.
- [ ] **Step 5: Verifica.** `corepack pnpm install && corepack pnpm typecheck && corepack pnpm test`: verdi, con almeno tutte le prove di prima più 2. `corepack pnpm --filter @taranto2127/game build`: il file principale cresce al massimo del 2% e three.js resta nel file separato. `VERSIONE_DATI` è identica. `corepack pnpm --filter @taranto2127/game verifica`: verde. `grep -rn "apps/game/src/\(iso\|compat\|bersaglio\)" docs packages apps --include=*.json --include=*.md --include=*.ts`, escluse le schede storiche in `docs/TASKS.md` e i documenti in `docs/superpowers/`: nessun risultato.
- [ ] **Step 6: Commit** `Tappa 1: mappa e compatibilità nei pacchetti comuni`

---

### Task 2: Guscio di `apps/citta`, protezione dalla pagina bianca e anteprima

**Files:**
- Create: `apps/citta/{package.json,tsconfig.json,vite.config.ts,vitest.config.ts,index.html}`, `apps/citta/src/{main.tsx,boot.tsx,texts.ts,styles.css,ui/App.tsx}`
- Modify: script `typecheck` della radice, `.github/workflows/*.yml`
- Test: `apps/citta/src/boot.test.tsx`

**Interfaces:**
- Consumes: `@taranto2127/web-compat/compat` e `/targets`.
- Produces: `STORAGE_PREFIX = 'taranto2127-citta:'`; `clearGameData(store: Pick<Storage, 'length' | 'key' | 'removeItem'>): void`; `markStarted(): void`; `<ErrorBoundary>`; `GAME_VERSION: string` (commit, impostato da Vite come in `apps/game`, e `'sviluppo'` nelle prove); `T`, l'oggetto con tutti i testi.

- [ ] **Step 1: Scrivi le prove** e verifica che falliscano:

```tsx
it('cancella solo le chiavi del nuovo gioco', () => {
  const store = memoryStorage({ 'taranto2127:partita': 'vecchia', 'taranto2127-citta:partita': 'nuova', altro: 'x' });
  clearGameData(store);
  expect(store.keys()).toEqual(['taranto2127:partita', 'altro']);
});
it('il prefisso non viene cancellato dal gioco attuale', () => {
  expect(STORAGE_PREFIX.startsWith('taranto2127:')).toBe(false);
});
it('index.html è un’anteprima, non indicizzata, e usa il prefisso nuovo', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  expect(html).toContain('<meta name="robots" content="noindex" />');
  expect(html).toContain("indexOf('taranto2127-citta:') === 0");
  expect(html).toContain('viewport-fit=cover');
});
```

  `memoryStorage(initial)` va in `apps/citta/src/test-support.ts`: implementa `Storage` e ha in più `keys()`. La usano anche i Task 4 e 5.

- [ ] **Step 2: Implementa il guscio.** La sentinella di `index.html` segue quella di `apps/game`: JavaScript vecchio, 10 secondi e gli stessi due pulsanti, ma con le chiavi nuove. «Riparti da zero» chiede conferma, perché cancella la partita. `base: './'` e `target: BERSAGLIO`. L'etichetta «Anteprima» è sempre visibile.
- [ ] **Step 3: Pubblica l'anteprima.** Nel workflow, dopo la costruzione del gioco: `pnpm --filter @taranto2127/citta build`, poi `cp -r apps/citta/dist apps/game/dist/anteprima`. Il gioco attuale non la linka.
- [ ] **Step 4: Verifica.** Prove, `typecheck` e costruzione verdi. Servendo in locale `apps/game/dist`, rispondono sia `/` sia `/anteprima/`. Un errore simulato all'avvio mostra il messaggio di guasto.
- [ ] **Step 5: Commit** `Tappa 1: guscio del nuovo gioco e anteprima`

---

### Task 3: Ritmo e orologio

**Files:**
- Create: `packages/content/data/ritmo.json`, `packages/content/schema/ritmo.schema.json`, `apps/citta/src/clock.ts`
- Modify: `packages/content/src/load.ts`, `docs/CONTENUTI.md`
- Test: `packages/content/src/content.test.ts`, `apps/citta/src/clock.test.ts`

**Interfaces:**
- Produces: `LoadedContent.pace: { secondsPerYear: number }`. Sta fuori da `rules` e `initialContent`, quindi non cambia `VERSIONE_DATI`. Il file contiene `{"secondiPerAnno": {"valore": 36, "stima": true, "motivazione": "Partita di circa un'ora (D26): valore di partenza, da tarare con le prove."}}`; lo schema ammette valori da 10 a 120.
- Produces in `clock.ts`:

```ts
export type Speed = 0 | 1 | 2;
export type HoldReason = 'loading' | 'portrait' | 'hidden' | 'menu' | 'dilemma' | 'ended' | 'other-tab' | 'newer-save';
export interface Clock { elapsedMs: number; speed: Speed; holds: readonly HoldReason[] }
export const MAX_STEP_MS = 1000;
export function createClock(elapsedMs?: number): Clock;            // velocità 1, nessun blocco
export function setSpeed(clock: Clock, speed: Speed): Clock;
export function hold(clock: Clock, reason: HoldReason): Clock;     // senza doppioni
export function release(clock: Clock, reason: HoldReason): Clock;
export function isRunning(clock: Clock): boolean;                 // velocità > 0 e nessun blocco
export function tick(clock: Clock, deltaMs: number, yearMs: number): { clock: Clock; yearClosed: boolean };
```

- [ ] **Step 1: Scrivi le prove** e verifica che falliscano:

```ts
const YEAR = 36_000;
const run = (clock: Clock, steps: number, delta: number) => {
  let years = 0;
  for (let i = 0; i < steps; i++) { const r = tick(clock, delta, YEAR); clock = r.clock; if (r.yearClosed) years++; }
  return { clock, years };
};
it('chiude un anno in 36 secondi a velocità normale e in 18 a velocità doppia', () => {
  expect(run(createClock(), 360, 100).years).toBe(1);
  expect(run(setSpeed(createClock(), 2), 180, 100).years).toBe(1);
});
it('conserva il resto quando chiude l’anno', () => {
  expect(tick(createClock(35_950), 100, YEAR)).toMatchObject({ yearClosed: true, clock: { elapsedMs: 50 } });
});
it('dopo ore in secondo piano avanza al massimo di un secondo', () => {
  expect(tick(createClock(), 3 * 3_600_000, YEAR)).toMatchObject({ yearClosed: false, clock: { elapsedMs: 1000 } });
});
it('ignora un tempo negativo', () => {
  expect(tick(createClock(500), -100, YEAR).clock.elapsedMs).toBe(500);
});
it('con due blocchi riparte solo quando finiscono entrambi', () => {
  const both = hold(hold(hold(createClock(), 'portrait'), 'dilemma'), 'portrait');
  expect(isRunning(release(both, 'portrait'))).toBe(false);
  expect(isRunning(release(release(both, 'portrait'), 'dilemma'))).toBe(true);
});
it('in pausa o bloccato non avanza', () => {
  expect(tick(setSpeed(createClock(), 0), 500, YEAR).clock.elapsedMs).toBe(0);
  expect(tick(hold(createClock(), 'menu'), 500, YEAR).clock.elapsedMs).toBe(0);
});
```

  In `content.test.ts`: `expect(loadContent().pace.secondsPerYear).toBe(36)`; con `valore: 5` `loadContent` lancia `ContentError`.

- [ ] **Step 2: Implementa** dati, schema, lettura e orologio. Il limite di un secondo si applica prima di moltiplicare per la velocità.
- [ ] **Step 3: Verifica** prove e `typecheck`; `VERSIONE_DATI` di `apps/game` è uguale al valore del Task 1.
- [ ] **Step 4: Commit** `Tappa 1: ritmo nei dati e orologio`

---

### Task 4: Formato dei salvataggi

**Files:**
- Create: `apps/citta/src/save.ts`, `apps/citta/src/__fixtures__/partita-v1.json`, `packages/content/data/pubblicati.json`, `packages/content/schema/pubblicati.schema.json`
- Modify: `packages/content/src/load.ts`
- Test: `apps/citta/src/save.test.ts`, `packages/content/src/content.test.ts`

**Interfaces:**
- Consumes: `GameState`, `validateState`, `advanceTurn` da `sim`; `LoadedContent`; `STORAGE_PREFIX`.
- Produces:

```ts
export const SAVE_FORMAT = 'taranto2127-citta';
export const SAVE_VERSION = 1;
export const KEYS = { current: `${STORAGE_PREFIX}partita`, previous: `${STORAGE_PREFIX}partita:prima`, aside: `${STORAGE_PREFIX}partita:da-parte` } as const;
/** Tratto di partita giocato con le stesse regole: commit del gioco e impronta dei dati. */
export interface RuleSpan { fromTurn: number; fromAction: number; gameVersion: string; dataVersion: string }
export interface CitySave {
  format: typeof SAVE_FORMAT; version: number; state: GameState; elapsedMs: number;
  spans: RuleSpan[]; reactions: never[]; savedAt: string;
}
export type Decoded = { kind: 'ok'; save: CitySave } | { kind: 'newer'; version: number } | { kind: 'damaged'; reason: string };
export type Loaded = { kind: 'none' } | { kind: 'ok'; save: CitySave; from: 'current' | 'previous' } | { kind: 'newer'; version: number } | { kind: 'damaged' };
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Readonly<Record<number, Migration>>;      // chiave n: conversione da n a n + 1
export function dataVersion(content: LoadedContent): string;       // impronta di rules, initialContent e pace
export function withCurrentSpan(spans: RuleSpan[], state: GameState, gameVersion: string, data: string): RuleSpan[];
export function decodeSave(text: string, content: LoadedContent, options?: { migrations?: Readonly<Record<number, Migration>>; version?: number }): Decoded;
export function loadSave(store: Storage, content: LoadedContent): Loaded;
export function writeSave(store: Storage, save: CitySave, content: LoadedContent): boolean;
export function setAside(store: Storage, text: string): boolean;
```

- Produces: `LoadedContent.published: { projects: string[]; policies: string[]; plantLots: string[]; dilemmas: Record<string, string[]> }`.

**Regole da rispettare:**
- `decodeSave` controlla, in quest'ordine: JSON e formato; versione intera ≥ 1; versione futura (`newer`); conversioni una alla volta; forma e tipi di tutti i campi, anche di ogni tratto (`elapsedMs` finito e non negativo, almeno un tratto); `validateState`. Poi controlla che il gioco possa continuare: se c'è un dilemma aperto, il suo identificativo deve esistere nelle regole; se non c'è e la partita è in corso, `advanceTurn` su quello stato non deve lanciare errori. Qualunque eccezione dà `damaged`: `decodeSave` non lancia mai.
- `loadSave` legge la copia corrente e, se è rovinata o manca, quella precedente. Se la corrente è `newer`, si ferma lì: aprire la precedente farebbe perdere i progressi.
- `writeSave` copia la versione corrente in `previous` solo se `decodeSave` la considera valida, poi scrive la nuova. Rifiuta di scrivere sopra una partita `newer`. Se la copia precedente non si può scrivere, prova comunque a scrivere quella nuova. Restituisce `false` se la nuova non è stata scritta.
- `withCurrentSpan` aggiunge un tratto solo se versione del gioco o impronta dei dati sono cambiate, con `fromTurn = state.turn` e `fromAction = state.history.length`. Le regole e il motore di ogni tratto si ritrovano nel commit indicato. Per questo la storia di `main` non si riscrive mai.
- `pubblicati.json` contiene tutti gli identificativi di oggi. Una prova controlla nei due sensi che ogni voce dell'elenco esista e che ogni contenuto sia nell'elenco. Da ora un contenuto superato si lascia nei dati e si rende non avviabile: non si toglie.

- [ ] **Step 1: Scrivi `save.test.ts`**, con `sample(overrides?: Partial<CitySave>): CitySave` (seme 7, 3 anni chiusi; agli eventuali dilemmi dà la prima risposta ammessa), e verifica che fallisca:

```ts
const text = (save: unknown) => JSON.stringify(save);
const decode = (save: unknown) => decodeSave(text(save), content);

it('scrive e rilegge la stessa partita, e dopo la rilettura dà lo stesso anno', () => {
  const store = memoryStorage(); const save = sample();
  expect(writeSave(store, save, content)).toBe(true);
  const loaded = loadSave(store, content);
  expect(loaded).toEqual({ kind: 'ok', save, from: 'current' });
  if (loaded.kind !== 'ok') throw new Error('non caricata');
  expect(advanceTurn(loaded.save.state, content.rules)).toEqual(advanceTurn(save.state, content.rules));
});
it('se la copia corrente è troncata usa la precedente', () => {
  const store = memoryStorage(); const first = sample();
  writeSave(store, first, content); writeSave(store, sample({ elapsedMs: 900 }), content);
  store.setItem(KEYS.current, '{"format":"tar');
  expect(loadSave(store, content)).toEqual({ kind: 'ok', save: first, from: 'previous' });
});
it('una copia rovinata non sostituisce quella precedente valida', () => {
  const store = memoryStorage({ [KEYS.current]: '{', [KEYS.previous]: text(sample()) });
  writeSave(store, sample({ elapsedMs: 900 }), content);
  expect(store.getItem(KEYS.previous)).toBe(text(sample()));
});
it('non apre e non sovrascrive una partita di una versione futura', () => {
  const newer = text({ ...sample(), version: SAVE_VERSION + 1 });
  const store = memoryStorage({ [KEYS.current]: newer, [KEYS.previous]: text(sample()) });
  expect(loadSave(store, content)).toEqual({ kind: 'newer', version: SAVE_VERSION + 1 });
  expect(writeSave(store, sample(), content)).toBe(false);
  expect(store.getItem(KEYS.current)).toBe(newer);
});
it('applica le conversioni in ordine, una volta ciascuna', () => {
  const calls: number[] = [];
  const step = (n: number): Migration => (old) => { calls.push(n); return old; };
  const result = decodeSave(text(sample({ version: 1 })), content, { version: 3, migrations: { 1: step(1), 2: step(2) } });
  expect(calls).toEqual([1, 2]);
  expect(result).toMatchObject({ kind: 'ok', save: { version: 3 } });
});
it.each([
  ['stato assente', () => ({ ...sample(), state: undefined })],
  ['quartiere assente', () => { const s = sample(); delete (s.state.districts as Partial<GameState['districts']>).tamburi; return s; }],
  ['tempo negativo', () => ({ ...sample(), elapsedMs: -1 })],
  ['nessun tratto', () => ({ ...sample(), spans: [] })],
  ['tratto senza versione dei dati', () => ({ ...sample(), spans: [{ fromTurn: 0, fromAction: 0, gameVersion: 'a' }] })],
  ['dilemma che non esiste più', () => { const s = sample(); s.state.openDilemmaId = 'tolto'; return s; }],
  ['politica che non esiste più', () => { const s = sample(); s.state.activePolicies = ['tolta']; s.state.policySince = { tolta: 0 }; return s; }],
  ['formato del gioco attuale', () => ({ formato: 'taranto2127-partita', versione: 1, seme: 1, turno: 0, storia: [] })],
  ['null', () => null],
])('riconosce una partita rovinata: %s', (_name, make) => {
  expect(decode(make()).kind).toBe('damaged');
});
it('segna un tratto nuovo solo quando cambiano versione o dati', () => {
  const { state } = sample();
  const one = withCurrentSpan([], state, 'a', 'x');
  expect(withCurrentSpan(one, state, 'a', 'x')).toEqual(one);
  expect(withCurrentSpan(one, state, 'a', 'y')).toHaveLength(2);
  expect(withCurrentSpan(one, state, 'b', 'x').at(-1)).toEqual({ fromTurn: 3, fromAction: state.history.length, gameVersion: 'b', dataVersion: 'x' });
});
it('se l’archivio rifiuta la scrittura restituisce false', () => {
  const store = memoryStorage(); store.setItem = () => { throw new DOMException('pieno', 'QuotaExceededError'); };
  expect(writeSave(store, sample(), content)).toBe(false);
});
it('apre la partita di prova della versione 1', () => {
  expect(decodeSave(readFixture('partita-v1.json'), content).kind).toBe('ok');
});
```

  Se una politica sconosciuta non fa fallire `advanceTurn`, `decodeSave` aggiunge un controllo esplicito su politiche, progetti (`definitionId`) e lotti. La prova deve passare comunque.

- [ ] **Step 2: Scrivi le prove degli identificativi pubblicati** in `content.test.ts`: l'elenco coincide con `rules.projects`, `rules.policies`, `rules.dilemmas` (opzioni comprese) e `initialContent.plantLots`, usando i nomi reali dei campi. Se si toglie dai dati un progetto presente nell'elenco, `loadContent` lancia `ContentError`.
- [ ] **Step 3: Implementa** `save.ts`, elenco e schema. Genera `partita-v1.json` con `sample()` a indentazione 2. Non si rigenera più dopo la pubblicazione.
- [ ] **Step 4: Verifica** con `corepack pnpm test`: verde. Prova inversa: se `loadSave` apre `previous` quando la corrente è `newer`, cade almeno una prova. Ripristina.
- [ ] **Step 5: Commit** `Tappa 1: salvataggi con versioni, conversioni e copia precedente`

---

### Task 5: La sessione di gioco

**Files:**
- Create: `apps/citta/src/session.ts`
- Test: `apps/citta/src/session.test.ts`

**Interfaces:**
- Consumes: i Task 2, 3 e 4; `applyAction`, `advanceTurn`, `createInitialState` e `Action` da `sim`.
- Produces:

```ts
export type Notice = 'save-failed' | 'recovered-previous' | 'damaged-aside' | 'turn-failed';
export type SaveStatus = 'saved' | 'failed' | 'off';
export interface SessionView {
  state: GameState; clock: Clock; notice: Notice | null; saveStatus: SaveStatus;
  resumed: boolean; hasAside: boolean;
}
export interface SessionDeps { content: LoadedContent; store: Storage | null; gameVersion: string; now: () => Date; newSeed: () => number }
export class Session {
  constructor(deps: SessionDeps);
  getView(): SessionView;                     // stesso oggetto finché nulla cambia (useSyncExternalStore)
  subscribe(listener: () => void): () => void;
  act(action: Action): { ok: true } | { ok: false; reason: string };
  tick(deltaMs: number): void;
  setSpeed(speed: Speed): void;
  hold(reason: HoldReason): void;
  release(reason: HoldReason): void;
  newGame(): void;
  saveNow(): void;
  onStorage(key: string | null, newValue: string | null): void;
  continueHere(): void;
  exportText(): string;
  importText(text: string): Decoded;
  asideText(): string | null;
  dismissNotice(): void;
}
```

**Regole da rispettare:**
- Con `store: null` la partita si può giocare: `saveStatus` è `'off'` e `notice` è `'save-failed'`.
- La sessione nasce con il blocco `loading`. Se l'archivio contiene una partita `newer`, aggiunge il blocco `newer-save`, imposta `saveStatus: 'off'` e non scrive.
- `damaged` mette da parte il testo corrente (o il precedente, se il corrente manca) e apre una partita nuova con `damaged-aside`. Se non riesce a metterlo da parte, disattiva il salvataggio automatico, così non lo sovrascrive. Se la lettura riesce con `previous`, conserva allo stesso modo la copia corrente rovinata, se c'è, e mostra `recovered-previous`.
- Si salva dopo ogni azione riuscita e ogni fine anno, e con `saveNow()` quando la pagina va in secondo piano. Se un salvataggio fallisce, il gioco continua e riprova all'occasione successiva.
- `tick` chiude al massimo un anno. Un dilemma aperto mette il blocco `dilemma`, la risposta lo toglie. A partita finita si mette `ended`. Se `advanceTurn` lancia un errore, lo stato resta quello di prima, la velocità va a 0 e appare `turn-failed`.
- `act` restituisce il motivo se il motore rifiuta l'azione. Con `newer-save` o `other-tab` l'azione si rifiuta senza toccare lo stato.
- `onStorage` riceve gli avvisi dalle altre schede. Se la chiave è quella corrente, oppure è `null` (archivio svuotato), e il contenuto è diverso dall'ultimo scritto da questa scheda, mette `other-tab` e smette di salvare. `continueHere()` rilegge l'archivio e riparte da lì. `saveNow()` non scrive mai mentre c'è `other-tab`.
- Gli avvisi tra schede possono arrivare in ritardo, per esempio a una scheda congelata. Prima di ogni scrittura si confronta quindi la copia corrente con l'ultima letta o scritta da questa scheda: se è diversa, si comporta come `onStorage` e non scrive.
- `newGame()` con `newer-save` mette prima da parte la partita futura, libera la chiave corrente e toglie il blocco. Se non riesce a metterla da parte, non fa niente. Con `other-tab` `newGame()` e `importText()` non fanno niente. Con `newer-save` `importText()` viene rifiutata finché il giocatore non sceglie «Nuova partita».
- `importText` non cambia niente se il risultato non è `ok`. Prima di sostituire la partita salva quella in corso, che diventa la copia precedente.

- [ ] **Step 1: Scrivi `session.test.ts`** e verifica che fallisca. Una prova per ogni riga, con `memoryStorage` e `now` fisso:

| Nome della prova | Controllo |
| --- | --- |
| parte ferma durante il caricamento | `tick(1000)` non cambia `elapsedMs`; dopo `release('loading')` diventa 1000 |
| chiude un anno e salva | dopo 36 `tick(1000)`: `state.turn === 1`; `loadSave` restituisce lo stesso stato |
| riprende anno e tempo trascorso | una seconda sessione sullo stesso archivio ha uguali `state` ed `elapsedMs` dopo `saveNow()`; `resumed === true` |
| il dilemma ferma e la risposta fa ripartire | con un dilemma aperto c'è il blocco `dilemma`; dopo `answer-dilemma` non c'è più |
| un'azione rifiutata non cambia niente | `act({kind:'cancel-project', projectId:'no'})` dà `ok: false`; `state` è lo stesso oggetto |
| un errore di fine anno non rompe il gioco | con regole che fanno lanciare un errore ad `advanceTurn` **solo dopo** l'avvio: stato identico, velocità 0, `turn-failed` |
| la partita futura resta intatta | dopo tick, azione e `saveNow()`, `KEYS.current` è identica; solo `newGame()` la sposta in `KEYS.aside` e riattiva il salvataggio |
| la partita rovinata resta da parte | `KEYS.aside` contiene il testo originale, anche dopo 3 salvataggi |
| la copia recuperata conserva quella rovinata | `recovered-previous`; `KEYS.aside` contiene la copia corrente rovinata |
| un'altra scheda ferma questa | dopo `onStorage(KEYS.current, altra)`: `other-tab`; con `saveNow()` l'archivio non cambia; `continueHere()` carica `altra` |
| senza avviso dall'altra scheda non sovrascrive | si scrive `altra` direttamente nell'archivio: `saveNow()` non la cambia e compare `other-tab` |
| un'altra scheda svuota l'archivio | `onStorage(null, null)` dopo `clear()`: `other-tab`; con `saveNow()` l'archivio resta vuoto |
| una sessione che salva non si blocca da sola | `onStorage(KEYS.current, testoAppenaScritto)` non mette blocchi |
| archivio pieno | `setItem` lancia un errore: il gioco continua con `saveStatus === 'failed'`. Quando torna a funzionare, il salvataggio successivo dà `'saved'` |
| senza archivio si può giocare ed esportare | `store: null`: l'anno avanza, `exportText()` si decodifica con `ok` |
| importazione | un testo sbagliato non cambia la partita; uno valido la sostituisce e quella di prima è in `KEYS.previous` |
| aggiornamento del gioco | salvata con `gameVersion: 'a'` e riaperta con `'b'`: stesso `state`, 2 tratti nel salvataggio successivo |
| vista stabile | due `getView()` senza cambi restituiscono lo stesso oggetto |

- [ ] **Step 2: Implementa `Session`.** La sessione non usa `window`: i collegamenti con il browser stanno nei componenti.
- [ ] **Step 3: Verifica** con `corepack pnpm test`: verde. Prova inversa: togli il confronto prima della scrittura e verifica che cada «senza avviso dall'altra scheda non sovrascrive». Ripristina.
- [ ] **Step 4: Commit** `Tappa 1: sessione di gioco`

---

### Task 6: Schermo, comandi e finestre

**Files:**
- Create: `apps/citta/src/ui/{useSession.ts,layers.tsx,PortraitNotice.tsx,TopBar.tsx,SpeedControls.tsx,Menu.tsx,DilemmaWindow.tsx,EndWindow.tsx,NoticeBar.tsx}`
- Modify: `apps/citta/src/{texts.ts,styles.css,main.tsx,ui/App.tsx}`
- Test: `apps/citta/src/ui/layers.test.ts`, `apps/citta/src/ui/ui.test.tsx`

**Interfaces:**
- Consumes: `Session`, `SessionView`, `T`, `content.texts.dilemmas`.
- Produces: `useSession(session: Session): SessionView`. Ogni comando sopra la mappa ha l'attributo `data-hud`.
- Produces in `layers.tsx`: `type Layer = { id: string; dismissible: boolean; openedAt: number }`; `openLayer(stack: Layer[], layer: Layer): Layer[]`; `closeTop(stack: Layer[]): Layer[]` (non chiude una finestra obbligatoria); `TAP_GUARD_MS = 450`; `acceptsTap(layer: Layer, now: number): boolean`; `<LayerHost>`, il contenitore delle finestre.

**Comportamento:**
- `useSession` usa `useSyncExternalStore`. Un solo `requestAnimationFrame` chiama `tick`. `visibilitychange` gestisce il blocco `hidden` e, quando la pagina si nasconde, chiama `saveNow()`; lo stesso fa `pagehide`. `storage` chiama `onStorage`. Alla rimozione del componente si tolgono tutti i collegamenti.
- Il blocco verticale dipende da `matchMedia('(orientation: portrait)')` **e** da un puntatore principale `coarse`. Una finestra stretta al computer non si blocca. Su un dispositivo touch la tastiera aperta non deve far apparire l'avviso: in questa tappa non ci sono campi di testo.
- Barra in alto: anno con la parte già trascorsa, fondi propri in milioni di euro, stato del salvataggio e menu. I comandi del tempo stanno in basso a destra. Pausa, normale e doppia si distinguono anche per icona e testo accessibile. Tutto rispetta `env(safe-area-inset-*)`.
- Menu (mette il blocco `menu`): esporta, importa con conferma, scarica la partita messa da parte (se c'è), nuova partita con conferma, schermo intero (solo se il browser lo permette) e crediti con attribuzione OpenStreetMap.
- Dilemma: titolo, testo, opzioni ed effetti dai dati; la finestra scorre a 640 × 300. Il testo delle conseguenze nascoste segue le stesse regole di `apps/game/src/cards.tsx`: non si mostra niente che là resti nascosto.
- Finale: solo anno e motivo della fine, con «Nuova partita». Il ritratto completo arriva nella tappa 6.
- `LayerHost` sposta il fuoco nella finestra aperta, lo trattiene e alla chiusura lo restituisce. Con una finestra aperta il resto della pagina è `inert`. Nei browser senza `inert` uno strato copre i tocchi e il fuoco resta gestito dal codice. Il tasto Indietro chiude la finestra in cima, senza uscire dal gioco. Se la finestra si chiude in altro modo, la voce aggiunta alla cronologia si consuma, così non si accumula.
- `NoticeBar` mostra gli avvisi della sessione. `newer-save` e `other-tab` sono invece finestre obbligatorie, rispettivamente con «Ricarica» e «Nuova partita», e «Continua qui».

- [ ] **Step 1: Scrivi le prove** e verifica che falliscano:

```ts
const L = (id: string, dismissible = true, openedAt = 0): Layer => ({ id, dismissible, openedAt });
it('chiude solo la finestra in cima', () => {
  expect(closeTop([L('menu'), L('conferma')]).map((l) => l.id)).toEqual(['menu']);
});
it('non chiude una finestra obbligatoria', () => {
  expect(closeTop([L('dilemma', false)])).toHaveLength(1);
});
it('non apre due volte la stessa finestra', () => {
  expect(openLayer([L('menu')], L('menu', true, 99))).toHaveLength(1);
});
it('ignora i tocchi per 450 ms', () => {
  expect(acceptsTap(L('menu', true, 1000), 1449)).toBe(false);
  expect(acceptsTap(L('menu', true, 1000), 1450)).toBe(true);
});
```

  In `ui.test.tsx`, con `renderToStaticMarkup`: la barra mostra «2027» e i fondi; la pausa ha `aria-pressed="true"` solo a velocità 0; la finestra del dilemma contiene tutte le opzioni e nessun pulsante di chiusura; ogni valore di `Notice` ha un testo non vuoto in `T`.

- [ ] **Step 2: Implementa** componenti e stili. Testi in `texts.ts`, al presente, sobri e senza termini tecnici. Testi da usare esattamente:
  - «Gira il telefono» / «Il gioco si vede in orizzontale. La partita è in pausa e riprende da qui.»
  - «Questa partita viene da una versione più nuova del gioco. Ricarica la pagina per aggiornarlo. La partita resta salvata.»
  - «La partita è aperta in un'altra scheda. Qui è in pausa, per non cancellare i progressi.» / «Continua qui»
  - «Non riesco a salvare in questo browser. Puoi continuare a giocare e salvare la partita in un file dal menu.»
  - «Non riesco ad aprire la partita salvata. L'ho messa da parte: puoi scaricarla dal menu.»
  - «L'ultimo salvataggio era rovinato: ho ripreso quello precedente.»
  - «Non sono riuscito a chiudere l'anno. Il gioco è in pausa e non hai perso niente.»

  Se il salvataggio non si è potuto mettere da parte, l'avviso non deve dire il contrario: in quel caso si usa il testo «Non riesco a salvare…».
- [ ] **Step 3: Verifica** prove, `typecheck` e costruzione.
- [ ] **Step 4: Commit** `Tappa 1: schermo, comandi e finestre`

---

### Task 7: Mappa e caricamento

**Files:**
- Create: `apps/citta/src/loading.ts`, `apps/citta/src/ui/{CityMap.tsx,LoadingScreen.tsx,PlaceCard.tsx}`, `apps/citta/scripts/immagini.ts`, `apps/citta/public/caricamento.webp`
- Modify: `apps/citta/src/{ui/App.tsx,texts.ts,styles.css}`, `docs/{GRAFICA,FONTI}.md`
- Test: `apps/citta/src/loading.test.ts`

**Interfaces:**
- Consumes: i sottopercorsi di `city-map` del Task 1 (solo tipi negli import fissi, il resto con `import()`); `Session`.
- Produces: `type LoadStep = 'code' | 'map-code' | 'city-built' | 'first-frame'`; `progressOf(done: ReadonlySet<LoadStep>): number`, che vale 10, 45, 90 e 100 dopo ogni passaggio, in quell'ordine; un passaggio fuori ordine non fa avanzare la barra; `<CityMap session onStep onFailure onMapReady />`.

- [ ] **Step 1: Scrivi `loading.test.ts`** e verifica che fallisca:

```ts
it('avanza solo con passaggi davvero completati, in ordine', () => {
  expect(progressOf(new Set())).toBe(0);
  expect(progressOf(new Set(['code']))).toBe(10);
  expect(progressOf(new Set(['code', 'city-built']))).toBe(10);
  expect(progressOf(new Set(['code', 'map-code', 'city-built', 'first-frame']))).toBe(100);
});
```

- [ ] **Step 2: Implementa `CityMap`.** Carica `scena`, `vita` e `looks` con `import()`, poi chiama `createCitta` e, a ogni cambio di stato, `setLots` e `setVita`. `areaLibera` usa `freeAreaFrom` sui rettangoli di `[data-hud]` visibili. Prima del lavoro pesante lascia disegnare un fotogramma, così la barra si aggiorna. `first-frame` arriva due fotogrammi dopo la costruzione. Alla rimozione chiama `dispose()`, anche se il caricamento finisce dopo. Deve reggere il doppio montaggio di `StrictMode`.
- [ ] **Step 3: Implementa il caricamento.** Immagine, «TARANTO2127», barra accessibile (`role="progressbar"`) e, alla fine, **«Inizia»** oppure **«Continua dal {anno}»**. Il pulsante toglie il blocco `loading`. L'immagine non si sposta quando arriva la mappa. Un errore di rete durante `import()` o `onFallback` apre «Non riesco a mostrare la mappa» con il motivo e «Riprova», che ricarica la pagina. Anche il blocco `loading` resta attivo. Se la mappa si ferma **durante** la partita, si salva, si rimette il blocco e appare lo stesso messaggio.
- [ ] **Step 4: Scheda del luogo.** Toccare un lotto o un quartiere mostra nome e descrizione dai dati, in una finestra che si può chiudere. La stessa scheda si apre da tastiera con l'elenco «Luoghi» del menu: contiene tutti i lotti e i quartieri, e per quelli presenti sulla mappa la inquadra (`focus`). Nessuna azione di gioco: arriverà nella tappa 2. In `verifica.ts` (Task 9, controllo 3) si apre e si chiude una scheda usando solo la tastiera.
- [ ] **Step 5: Crea l'immagine** con `immagini.ts`, che fotografa la nostra mappa a 1600 × 720 in WebP, al massimo 200 KB. Nessun servizio esterno e nessun costo. Annota origine, licenza e attribuzione OpenStreetMap in `GRAFICA.md` e `FONTI.md`. **Michele approva l'immagine.**
- [ ] **Step 6: Verifica** prove, `typecheck` e costruzione. Il file iniziale non contiene three.js. Ricarica la pagina per 5 volte: nessun errore in console.
- [ ] **Step 7: Commit** `Tappa 1: mappa e schermata di caricamento`

---

### Task 8: Installazione e pannello di misura

**Files:**
- Create: `apps/citta/public/{manifest.webmanifest,icona-192.png,icona-512.png}`, `apps/citta/src/measure.ts`, `apps/citta/src/ui/MeasurePanel.tsx`
- Modify: `apps/citta/{index.html,scripts/immagini.ts,src/ui/App.tsx}`
- Test: `apps/citta/src/measure.test.ts`

**Interfaces:**
- Produces: `summarizeFrames(timesMs: readonly number[]): { fps: number; p95Ms: number } | null` (`null` sotto i 30 fotogrammi; `fps` è la media; per `p95Ms` si usa `percentile95` di `city-map/iso/livelli`, che non importa three.js); `downloadedBytes(entries: readonly { transferSize?: number }[]): number`.

- [ ] **Step 1: Scrivi le prove** e verifica che falliscano:

```ts
it('calcola media e 95° percentile', () => {
  expect(summarizeFrames(Array(60).fill(20))).toEqual({ fps: 50, p95Ms: 20 });
  expect(summarizeFrames([20, 20])).toBeNull();
});
it('somma i byte scaricati', () => {
  expect(downloadedBytes([{ transferSize: 100 }, {}, { transferSize: 50 }])).toBe(150);
});
it('il manifest chiede l’orizzontale e resta dentro l’anteprima', () => {
  const m = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  expect(m).toMatchObject({ orientation: 'landscape', display: 'fullscreen', start_url: './', scope: './' });
});
```

- [ ] **Step 2: Implementa.** Le icone si disegnano dal codice, con i colori della bandiera della città, senza stemmi ufficiali. **Niente service worker**: non serve in questa tappa e potrebbe trattenere versioni vecchie del gioco.
- [ ] **Step 3: Pannello di misura**, visibile solo con `?misura=1`. Mostra fotogrammi al secondo e 95° percentile dall'ultimo «Azzera», livello di dettaglio, secondi fino a «Inizia», megabyte scaricati in questa apertura, misure dello schermo, versione del gioco e versione del browser, senza altri dati. I valori restano sul telefono: Michele manda una schermata. Il pannello non conta nel limite del 25%.
- [ ] **Step 4: Verifica** prove e costruzione. Nel browser con `?misura=1` i valori si aggiornano; senza parametro il pannello non c'è.
- [ ] **Step 5: Commit** `Tappa 1: installazione e pannello di misura`

---

### Task 9: Prove nel browser, revisione e prima pubblicazione

**Files:**
- Create: `apps/citta/scripts/verifica.ts` (script `verifica` nel `package.json`)
- Modify: `docs/{ARCHITETTO,GRAFICA}.md`, `CLAUDE.md` (solo tabella dei moduli: aggiungi `packages/city-map` e `packages/web-compat`)

- [ ] **Step 1: Scrivi `verifica.ts`** con playwright-core ed Edge (`channel: 'msedge'`), sul gioco costruito. Il server si chiude in un `finally`. Per accorciare gli anni si usa `page.clock` di Playwright: nel gioco pubblicato non si aggiungono scorciatoie. Controlli:
  1. A 640 × 300 e 915 × 412 (tocco) e a 1280 × 720 (mouse): da «Inizia» alla partita senza errori in console né scorrimento della pagina. L'unione dei rettangoli `[data-hud]` visibili, non la loro somma, copre al massimo il 25% a 640 × 300. Pulsanti di almeno 44 × 44 px, testi di almeno 14 px e nessun comando fuori schermo.
  2. Da 915 × 412 a 412 × 915 e ritorno: in verticale compare l'avviso e il tempo si ferma; al ritorno anno e tempo trascorso sono quelli di prima.
  3. Un vero tocco (`touchscreen.tap`) su un lotto apre la scheda, e il click che segue non la chiude né preme pulsanti. X, tocco fuori, Esc e Indietro la chiudono. Il dilemma non si chiude con nessuno di questi quattro modi.
  4. Trascinamento con un dito, ingrandimento con due dita e rotella cambiano davvero la vista.
  5. Pausa, normale e doppia velocità; chiusura di un anno; un dilemma con la sua risposta; ricarica della pagina e ripresa dallo stesso punto.
  6. Copia corrente rovinata, partita futura, due schede dello stesso contesto, archivio che rifiuta le scritture (`addInitScript`), esportazione seguita da importazione. Per ognuno si controllano il testo mostrato **e** il contenuto finale dell'archivio.
  7. Codice della mappa non scaricabile (`page.route` con `abort`): messaggio con «Riprova», mai una pagina bianca.
  8. Una partita del gioco attuale e una nuova sullo stesso indirizzo: «Riparti da zero» di ciascun gioco non tocca quella dell'altro.
  9. Contrasto dei testi calcolato sui colori effettivi: almeno 4,5:1. Gli sfondi dei comandi sono opachi, così il risultato non dipende dalla mappa.
- [ ] **Step 2: Esegui la verifica** con `corepack pnpm --filter @taranto2127/citta verifica`. Deve passare. Conserva in `docs/schermate/tappa1/` una schermata per misura. Controlla che non restino server accesi.
- [ ] **Step 3: Clone pulito del ramo:** `corepack pnpm install --frozen-lockfile`, `typecheck`, `test` (sotto il minuto), `test:lungo`, costruzione dei due giochi e verifica nel browser di entrambi. Tutto verde. `git diff main -- packages/sim`: nessuna differenza. `VERSIONE_DATI` di `apps/game` è identica.
- [ ] **Step 4: Aggiorna i documenti**, poi fai rivedere l'intero ramo all'agente con il modello **Fable**: gli si danno documento di progetto, piano e ramo, senza riassunti dell'architetto. Ogni problema grave si corregge con una prova che prima fallisce. Poi si ripete lo Step 3.
- [ ] **Step 5: Michele approva** schermate, testi, immagine di caricamento e icona, e dà il sì all'unione. Unisci in `main` mantenendo i commit, senza riscriverli. Controlla la pubblicazione, il gioco attuale e `https://supermik1988.github.io/taranto2127/anteprima/`.

---

### Task 10: Prova sul telefono e aggiornamento vero

**Files:**
- Modify: `apps/citta/src/{save.ts,save.test.ts,session.ts,session.test.ts}`, `docs/ARCHITETTO.md`, documento di progetto (sezione 5, limiti)
- Create: `apps/citta/src/__fixtures__/partita-v2.json`

**Interfaces:**
- Produces: `SAVE_VERSION = 2`; `CitySave.speed: 1 | 2`, l'ultima velocità diversa dalla pausa; `MIGRATIONS[1]`, che aggiunge `speed: 1`. Alla riapertura si riparte da quella velocità, dopo «Continua».

- [ ] **Step 1: Michele prova la versione pubblicata** con `?misura=1`: carica il gioco in 4G, sposta e ingrandisce la mappa per 30 secondi, manda una schermata del pannello, gioca almeno 3 anni, gira il telefono, chiude il browser e riapre. Annota i risultati. **Non si prosegue se la ripresa non funziona.** Se fotogrammi, tempo o peso sono fuori limite, si cerca la causa e si propone a Michele una correzione o un limite diverso. Le misure si scrivono nella sezione 5 del documento di progetto.
- [ ] **Step 2: Scrivi le prove della versione 2** e verifica che falliscano:

```ts
it('converte la partita della versione 1', () => {
  const before = JSON.parse(readFixture('partita-v1.json'));
  const result = decodeSave(readFixture('partita-v1.json'), content);
  expect(result).toMatchObject({ kind: 'ok', save: { version: 2, speed: 1, elapsedMs: before.elapsedMs } });
  if (result.kind === 'ok') expect(result.save.state).toEqual(before.state);
});
it('rifiuta una velocità non valida', () => {
  expect(decode({ ...sample(), speed: 0 }).kind).toBe('damaged');
});
```

  In `session.test.ts`: dopo velocità 2, pausa, `saveNow()` e riapertura, la velocità è 2 e il blocco `loading` c'è ancora.

- [ ] **Step 3: Implementa** la versione 2 e crea `partita-v2.json`. `partita-v1.json` resta identica.
- [ ] **Step 4: Verifica** come nel Task 9, Step 3. Fable rivede le modifiche fatte dopo la prima unione. Con il sì di Michele, unisci e controlla la pubblicazione.
- [ ] **Step 5: Michele riapre la stessa partita** sul telefono, dopo aver ricaricato la pagina: anno e città sono quelli di prima. Il salvataggio esportato ha `version: 2` e almeno 2 tratti.
- [ ] **Step 6: Chiudi la tappa.** Aggiorna lo stato in `docs/ARCHITETTO.md`, con misure e limiti confermati o corretti. Anche questo commit segue prove e unione. Poi l'architetto propone il piano della tappa 2.

## Che cosa resta fuori dalla tappa 1

Costruzione sulla mappa, guida, popolazione che cambia e cittadini (tappa 2 e successive); nuovi quartieri (tappa 3); server e modello (tappa 4); città intera, Consiglio e Cronaca (tappa 5); suoni e ritratto finale (tappa 6). Nella tappa 1 i dilemmi hanno una finestra semplice, perché senza risposta il motore non avanza. La loro forma sulla mappa arriva nella tappa 5.
