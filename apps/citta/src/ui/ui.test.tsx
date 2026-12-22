/** Le schermate, rese in testo senza browser. */
import { loadContent } from '@taranto2127/content';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Session, type Notice } from '../session.js';
import { memoryStorage, sampleSave } from '../test-support.js';
import { T } from '../texts.js';
import { CompareWindow, LotWorks, PlanWindow, SkipWindow, StopWindow } from './Build.js';
import { DilemmaWindow } from './DilemmaWindow.js';
import { EndWindow } from './EndWindow.js';
import { LoadingScreen, MapFailure } from './LoadingScreen.js';
import { Credits, Menu } from './Menu.js';
import { NoticeBar } from './NoticeBar.js';
import { PlaceCard, PlaceList, placesOf } from './Places.js';
import { SpeedControls } from './SpeedControls.js';
import { TopBar } from './TopBar.js';

const content = loadContent();
const noop = () => undefined;
const newSession = () => new Session({ content, store: memoryStorage(), gameVersion: 'a', now: () => new Date(0), newSeed: () => 7 });

describe('barra in alto', () => {
  it('mostra l’anno, quanto ne è passato, i fondi e lo stato del salvataggio', () => {
    const view = newSession().getView();
    const out = renderToStaticMarkup(
      <TopBar view={{ ...view, clock: { ...view.clock, elapsedMs: 9000 } }} secondsPerYear={36} onMenu={noop} onPlaces={noop} />,
    );
    expect(out).toContain('2027');
    expect(out).toContain('aria-valuenow="25"');
    expect(out).toContain(`${Math.round(view.state.economy.funds.own).toLocaleString('it-IT')} ${T.top.millions}`);
    expect(out).toContain(T.top.save.saved);
    // In alto a destra: i due pulsanti rotondi con il nome scritto sotto.
    expect(out).toContain(T.tools.menu);
    expect(out).toContain(T.tools.places);
    expect(out).toContain(`aria-label="${T.openMenu}"`);
    expect(out).toContain(`aria-label="${T.openPlaces}"`);
    expect(out).toContain('data-hud');
  });

  it('un disavanzo si capisce anche senza il colore', () => {
    const view = newSession().getView();
    const state = structuredClone(view.state);
    state.economy.funds.own = -12.4;
    expect(renderToStaticMarkup(<TopBar view={{ ...view, state }} secondsPerYear={36} onMenu={noop} onPlaces={noop} />)).toMatch(/[-−]12/);
  });

  it('ogni stato del salvataggio ha un testo diverso', () => {
    expect(new Set(Object.values(T.top.save)).size).toBe(3);
  });
});

describe('comandi del tempo', () => {
  it('è premuto solo il comando della velocità in uso', () => {
    for (const speed of [0, 1, 2] as const) {
      const out = renderToStaticMarkup(<SpeedControls speed={speed} onChange={noop} />);
      const buttons = out.match(/<button[^>]*>/g) ?? [];
      expect(buttons).toHaveLength(3);
      expect(buttons.map((b) => b.includes('aria-pressed="true"'))).toEqual([0, 1, 2].map((s) => s === speed));
      expect(buttons[0]).toContain(`aria-label="${T.speed[0]}"`);
    }
  });
});

describe('dilemma', () => {
  it('contiene tutte le opzioni, nessun modo per chiuderlo, e non si conferma senza scegliere', () => {
    for (const id of Object.keys(content.rules.dilemmas)) {
      const save = sampleSave(content);
      save.state.openDilemmaId = id;
      const out = renderToStaticMarkup(<DilemmaWindow state={save.state} content={content} titleId="t" onAnswer={noop} onMenu={noop} />);
      const options = Object.keys(content.rules.dilemmas[id]!.options);
      expect(out.match(/type="radio"/g), id).toHaveLength(options.length);
      for (const option of options) expect(out, id).toContain(`value="${option}"`);
      expect(out, id).not.toContain(T.close);
      expect(out, id).toMatch(/disabled=""[^>]*data-testid="conferma-scelta"|data-testid="conferma-scelta"[^>]*disabled=""/);
    }
  });

  it('non dice quali opzioni sono nascoste', () => {
    const [id, dilemma] = Object.entries(content.rules.dilemmas).find(([, d]) => Object.values(d.options).some((o) => o.hidden))!;
    const save = sampleSave(content);
    save.state.openDilemmaId = id;
    const rules = structuredClone(content.rules);
    for (const option of Object.values(rules.dilemmas[id]!.options)) option.hidden = !option.hidden;
    const draw = (c: typeof content) =>
      renderToStaticMarkup(<DilemmaWindow state={save.state} content={c} titleId="t" onAnswer={noop} onMenu={noop} />);
    expect(Object.values(dilemma.options).some((o) => o.hidden)).toBe(true);
    expect(draw({ ...content, rules })).toBe(draw(content));
  });
});

describe('fine e avvisi', () => {
  it('ogni finale dice l’anno e un motivo diverso', () => {
    const reasons = (['ended-2127', 'ended-bankrupt', 'ended-abandoned'] as const).map((status) => {
      const state = { ...newSession().getView().state, status, turn: 41 };
      const out = renderToStaticMarkup(<EndWindow state={state} titleId="t" onNewGame={noop} onMenu={noop} />);
      expect(out).toContain('2068');
      return T.end.reasons[status];
    });
    expect(new Set(reasons).size).toBe(3);
  });

  it('ogni avviso ha il suo testo e si può chiudere', () => {
    const all: Record<Notice, true> = { 'save-failed': true, 'recovered-previous': true, 'damaged-aside': true, 'turn-failed': true };
    for (const notice of Object.keys(all) as Notice[]) {
      expect(T.notices[notice].length).toBeGreaterThan(20);
      const out = renderToStaticMarkup(<NoticeBar notice={notice} onClose={noop} />);
      expect(out).toContain(`aria-label="${T.close}"`);
    }
    expect(renderToStaticMarkup(<NoticeBar notice={null} onClose={noop} />)).toBe('');
  });
});

describe('menu', () => {
  const props = { titleId: 't', onClose: noop, onExport: noop, onImportFile: noop, onDownloadAside: noop, onNewGame: noop, onPlaces: noop, onCredits: noop, message: null };

  it('offre lo schermo intero e le partite messe da parte solo quando ci sono, un pulsante per ciascuna', () => {
    const without = renderToStaticMarkup(<Menu {...props} asides={[]} onFullscreen={null} />);
    expect(without).not.toContain(T.menu.asideNewer);
    expect(without).not.toContain(T.menu.asideDamaged);
    expect(without).not.toContain(T.menu.fullscreen);
    const all = renderToStaticMarkup(<Menu {...props} asides={['newer', 'damaged']} onFullscreen={noop} />);
    expect(all).toContain(T.menu.asideNewer);
    expect(all).toContain(T.menu.asideDamaged);
    expect(all).toContain(T.menu.fullscreen);
    expect(renderToStaticMarkup(<Menu {...props} asides={['damaged']} onFullscreen={null} />)).not.toContain(T.menu.asideNewer);
  });

  it('porta ai crediti, dove c’è l’attribuzione di OpenStreetMap per esteso con il link alla licenza', () => {
    expect(renderToStaticMarkup(<Menu {...props} asides={[]} onFullscreen={null} />)).toContain(T.menu.credits);
    const out = renderToStaticMarkup(<Credits titleId="t" onClose={noop} />);
    expect(out).toContain('© OpenStreetMap contributors');
    expect(out).toContain('ODbL');
    expect(out).toContain('https://www.openstreetmap.org/copyright');
    // Le note obbligatorie delle immagini e del rilievo stanno solo qui, non sulla mappa (D51).
    expect(out).toContain('Contains modified Copernicus Sentinel data 2026');
    expect(out).toContain('all rights reserved');
  });
});

describe('caricamento', () => {
  it('mentre carica mostra la barra e nessun pulsante', () => {
    const out = renderToStaticMarkup(<LoadingScreen progress={45} resumeYear={null} onStart={noop} />);
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuenow="45"');
    expect(out).toContain(T.title);
    expect(out).not.toContain('OpenStreetMap');
    expect(T.logo.word + T.logo.year).toBe(T.title);
    expect(out).not.toContain('<button');
  });

  it('alla fine offre di iniziare o di continuare dall’anno giusto', () => {
    expect(renderToStaticMarkup(<LoadingScreen progress={100} resumeYear={null} onStart={noop} />)).toContain('Inizia');
    expect(renderToStaticMarkup(<LoadingScreen progress={100} resumeYear={2041} onStart={noop} />)).toContain('Continua dal 2041');
  });

  it('se la mappa non si può mostrare dice perché e fa riprovare', () => {
    const out = renderToStaticMarkup(<MapFailure reason="motivo di prova" />);
    expect(out).toContain(T.mapFailure.title);
    expect(out).toContain('motivo di prova');
    expect(out).toContain(T.mapFailure.retry);
  });
});

describe('luoghi', () => {
  it('l’elenco contiene tutti i lotti e tutti i quartieri', () => {
    const places = placesOf(content);
    expect(places.map((p) => p.id).sort()).toEqual([...Object.keys(content.texts.plantLots), ...Object.keys(content.texts.districts)].sort());
    const out = renderToStaticMarkup(<PlaceList places={places} titleId="t" onSelect={noop} onClose={noop} />);
    for (const place of places) expect(out).toContain(place.name);
  });

  it('la scheda mostra nome e descrizione e si può chiudere', () => {
    const place = placesOf(content)[0]!;
    const out = renderToStaticMarkup(<PlaceCard place={place} titleId="t" onClose={noop} />);
    expect(out).toContain(place.name);
    expect(out).toContain(place.description.slice(0, 20));
    expect(out).toContain(`aria-label="${T.close}"`);
    // «Porta la vista qui» solo dove la mappa ci sa andare (città nuova).
    expect(out).not.toContain(T.places.show);
    expect(renderToStaticMarkup(<PlaceCard place={place} titleId="t" onClose={noop} onShow={noop} />)).toContain(T.places.show);
    // Lo stato del lotto si legge anche qui: le etichette sulla mappa i lettori di schermo non le vedono.
    expect(renderToStaticMarkup(<PlaceCard place={place} titleId="t" onClose={noop} status={T.lots.looks.lavori} />)).toContain(T.lots.looks.lavori);
  });
});

describe('costruire su un lotto', () => {
  const lotId = 'lotto-parchi-minerali';
  const lot = { content, lotId, lotName: 'Parchi minerali', titleId: 't', onClose: noop };
  const state = newSession().getView().state;
  const building = sampleSave(content).state; // un cantiere per l'energia sul primo lotto
  const yes = () => true;

  it('un lotto fermo offre solo di trasformarlo', () => {
    const out = renderToStaticMarkup(<LotWorks state={state} content={content} lotId={lotId} onBuild={noop} onSkip={noop} onStop={noop} />);
    expect(out).toContain(T.build.transform);
    expect(out).not.toContain('data-testid="ferma"');
    expect(out).not.toContain('data-testid="fasi"');
  });

  it('un cantiere mostra le fasi e si può fermare', () => {
    const out = renderToStaticMarkup(<LotWorks state={building} content={content} lotId={building.plantLots[0]!.id} onBuild={noop} onSkip={noop} onStop={noop} />);
    expect(out.match(/aria-current="step"/g)).toHaveLength(1);
    expect(out).toContain(T.build.stopWorks);
  });

  it('il confronto mostra le quattro strade; quella di adesso è spenta e dice perché', () => {
    const out = renderToStaticMarkup(<CompareWindow {...lot} state={building} lotId={building.plantLots[0]!.id} onChoose={noop} />);
    for (const name of Object.values(T.build.paths)) expect(out).toContain(name);
    // Spenta ma raggiungibile con Tab: così il perché si sente anche con un lettore di schermo.
    expect(out.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(out).toContain(T.build.already);
  });

  it('l’anteprima dice durata, costo per fondo, vantaggi e svantaggi, e non ha numeri senza nome', () => {
    for (const path of ['green-steel', 'remediation', 'energy', 'sea-culture'] as const) {
      const out = renderToStaticMarkup(<PlanWindow {...lot} state={state} path={path} onAct={yes} />);
      for (const text of [T.build.years, T.build.good, T.build.bad, T.build.start, T.build.funds.state]) expect(out, path).toContain(text);
      expect(out, path).not.toMatch(/undefined|NaN|districts\.|-0,0/);
    }
  });

  it('la scorciatoia dice che cosa si salta e mai quanto si rischia', () => {
    for (const phase of ['permitting', 'tender'] as const) {
      const s = structuredClone(building);
      Object.assign(s.projects[0]!, { phase, turnsLeftInPhase: 2 });
      const out = renderToStaticMarkup(<SkipWindow {...lot} state={s} lotId={s.plantLots[0]!.id} onAct={yes} />);
      expect(out).toContain(T.build.skipWhat[phase]);
      expect(out).toContain(T.build.skipRule);
      expect(out).not.toMatch(/%|probabil|rischi|scandal/i);
    }
  });

  it('a partita finita non si offre niente e nessuna finestra resta vuota', () => {
    const s = { ...structuredClone(building), status: 'ended-2127' as const };
    Object.assign(s.projects[0]!, { phase: 'permitting' });
    const id = s.plantLots[0]!.id;
    expect(renderToStaticMarkup(<LotWorks state={s} content={content} lotId={id} onBuild={noop} onSkip={noop} onStop={noop} />)).not.toContain('<button');
    expect(renderToStaticMarkup(<SkipWindow {...lot} state={s} lotId={id} onAct={yes} />)).toContain(T.build.impossible);
    expect(renderToStaticMarkup(<StopWindow {...lot} state={s} lotId={id} onAct={yes} />)).toContain(T.build.impossible);
  });

  it('fermare chiede conferma e dice che i soldi spesi non tornano', () => {
    const out = renderToStaticMarkup(<StopWindow {...lot} state={building} lotId={building.plantLots[0]!.id} onAct={yes} />);
    expect(out).toContain(T.build.replacesWorks);
    expect(out).toContain('data-testid="annulla"');
  });
});
