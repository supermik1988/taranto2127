import type { LoadedContent } from '@taranto2127/content';
import { yearOfTurn, type Action, type ActivePath } from '@taranto2127/sim';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { markStarted } from '../boot.js';
import { progressOf, type LoadStep } from '../loading.js';
import type { Session } from '../session.js';
import { T } from '../texts.js';
import { CompareWindow, LotWorks, PlanWindow, SkipWindow, StopWindow } from './Build.js';
import { CityMap, type MapControls } from './CityMap.js';
import { DilemmaWindow } from './DilemmaWindow.js';
import { downloadText, fullscreenAction } from './device.js';
import { EndWindow } from './EndWindow.js';
import { LayerHost, LayerTitle, closeTop, isModal, openLayer, requiredLayer, titleIdOf, type Layer } from './layers.js';
import { LoadingScreen, MapFailure } from './LoadingScreen.js';
import { MeasurePanel } from './MeasurePanel.js';
import { lotLook } from '@taranto2127/city-map/looks';
import { lotStatus, wantsNewCity } from '../new-city.js';
import { NewCityMap } from './NewCityMap.js';
import { wantsMeasure } from '../measure.js';
import { Credits, Menu } from './Menu.js';
import { NoticeBar } from './NoticeBar.js';
import { PlaceCard, PlaceList, placesOf } from './Places.js';
import { PortraitNotice } from './PortraitNotice.js';
import { SpeedControls } from './SpeedControls.js';
import { TopBar } from './TopBar.js';
import { useSession } from './useSession.js';

/** Oltre questa misura un file non è una partita: non si legge nemmeno. */
const MAX_FILE_BYTES = 5_000_000;

type OpenId = 'menu' | 'confirm-new' | 'confirm-import' | 'places' | 'place' | 'credits' | 'build' | 'build-plan' | 'build-skip' | 'build-stop';

/** Una finestra con un testo e due scelte. */
function Confirm({ id, title, children, yes, onYes, onNo }: { id: string; title: string; children: ReactNode; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <>
      <LayerTitle id={titleIdOf(id)} title={title} onClose={onNo} />
      {children}
      <div className="layer-buttons">
        <button type="button" className="primary" onClick={onYes} data-testid="conferma">
          {yes}
        </button>
        <button type="button" onClick={onNo} data-testid="annulla">
          {T.cancel}
        </button>
      </div>
    </>
  );
}

export function App({ session, content }: { session: Session; content: LoadedContent }) {
  const view = useSession(session);
  const { state, clock } = view;
  const [stack, setStack] = useState<Layer[]>([]);
  const [importText, setImportText] = useState('');
  const [menuMessage, setMenuMessage] = useState<string | null>(null);
  const [newerFailed, setNewerFailed] = useState(false);

  useEffect(() => markStarted(), []);

  // ---------- Caricamento e mappa ----------
  const [steps, setSteps] = useState<ReadonlySet<LoadStep>>(() => new Set<LoadStep>(['code']));
  const [failure, setFailure] = useState<string | null>(null);
  const map = useRef<MapControls | null>(null);
  const onStep = useCallback((step: LoadStep) => setSteps((s) => (s.has(step) ? s : new Set([...s, step]))), []);
  const onFailure = useCallback(
    (reason: string) => {
      // Può succedere anche durante la partita: si salva e si ferma il tempo.
      session.saveNow();
      session.hold('loading');
      setFailure(reason);
    },
    [session],
  );
  const loading = clock.holds.includes('loading');
  // Per il pannello di misura: quando la pagina ha offerto «Inizia».
  const [readySeconds, setReadySeconds] = useState<number | null>(null);
  const ready = progressOf(steps) >= 100;
  useEffect(() => {
    if (ready) setReadySeconds((s) => s ?? performance.now() / 1000);
  }, [ready]);
  const measuring = useMemo(() => wantsMeasure(window.location.search), []);
  const newCity = useMemo(() => wantsNewCity(window.location.search), []);
  const lotNames = useMemo(() => Object.fromEntries(Object.entries(content.texts.plantLots).map(([id, t]) => [id, t.nome])), [content]);
  // Sotto la schermata di caricamento la mappa e i comandi non ricevono tocchi né fuoco.
  const covered = useRef<HTMLDivElement>(null);
  useEffect(() => void covered.current?.toggleAttribute('inert', loading), [loading]);
  const places = useMemo(() => placesOf(content), [content]);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const place = places.find((p) => p.id === placeId);
  /** La strada di cui si guarda l'anteprima. */
  const [path, setPath] = useState<ActivePath>('remediation');

  // La finestra obbligatoria sta sotto a quelle aperte dal giocatore, così il menu si
  // può aprire anche da lì. Quando ne arriva una nuova, le altre si chiudono.
  const first = requiredLayer(clock.holds);
  // Durante il caricamento compaiono solo le finestre che proteggono la partita.
  const required = loading && (first === 'ended' || first === 'dilemma') ? null : first;
  const requiredKey = required === 'dilemma' ? `dilemma:${state.openDilemmaId ?? ''}:${state.turn}` : required;
  const base = useMemo<Layer[]>(
    () => (required === null ? [] : [{ id: required, dismissible: false, openedAt: performance.now() }]),
    // requiredKey distingue due dilemmi diversi: ognuno ha il suo tempo di apertura.
    [required, requiredKey],
  );
  useEffect(() => setStack([]), [requiredKey]);
  const layers = [...base, ...stack];

  // La scheda di un luogo si legge con il tempo che scorre; tutto il resto lo ferma.
  const menuOpen = stack.some((l) => l.id !== 'place');
  useEffect(() => {
    if (!menuOpen) return;
    session.hold('menu');
    return () => session.release('menu');
  }, [menuOpen, session]);

  const open = (id: OpenId) => setStack((s) => openLayer(s, { id, dismissible: true, openedAt: performance.now() }));
  const close = () => setStack(closeTop);
  const openMenu = () => {
    setMenuMessage(null);
    open('menu');
  };

  const onSelect = useCallback((id: string) => {
    setPlaceId(id);
    setStack((s) => openLayer(s, { id: 'place', dismissible: true, openedAt: performance.now(), modal: false }));
  }, []);
  /** Toccare la mappa fuori dai luoghi chiude la scheda, come toccare fuori da una finestra. */
  const onTapEmpty = useCallback(() => setStack((s) => s.filter((l) => l.id !== 'place')), []);
  /** Dall'elenco: si chiude il menu e, se il luogo è sulla mappa, la mappa lo inquadra. */
  const showPlace = (id: string) => {
    setPlaceId(id);
    setStack([{ id: 'place', dismissible: true, openedAt: performance.now(), modal: false }]);
    map.current?.focus(id);
  };

  /** Un'azione confermata su un lotto: se il motore l'accetta, resta aperta solo la scheda del lotto. */
  const actOnLot = (action: Action): boolean => {
    const { ok } = session.act(action);
    if (ok) setStack((s) => s.filter((l) => l.id === 'place'));
    return ok;
  };

  const readFile = async (file: File) => {
    setMenuMessage(null);
    if (file.size > MAX_FILE_BYTES) return setMenuMessage(T.menu.fileDamaged);
    try {
      setImportText(await file.text());
      open('confirm-import');
    } catch {
      setMenuMessage(T.menu.fileDamaged);
    }
  };
  const importGame = () => {
    const result = session.importText(importText);
    if (result.kind === 'ok') return setStack([]);
    setMenuMessage(result.kind === 'newer' ? T.menu.fileNewer : T.menu.fileDamaged);
    close();
  };
  const startNewGame = () => {
    session.newGame();
    setNewerFailed(session.getView().clock.holds.includes('newer-save'));
    setStack([]);
  };

  const render = (layer: Layer): ReactNode => {
    const titleId = titleIdOf(layer.id);
    switch (layer.id) {
      case 'menu':
        return (
          <Menu
            titleId={titleId}
            asides={view.asides}
            message={menuMessage}
            onClose={close}
            onExport={() => downloadText(`taranto2127-${yearOfTurn(state.turn)}.json`, session.exportText())}
            onImportFile={(file) => void readFile(file)}
            onDownloadAside={(kind) => {
              const text = session.asideText(kind);
              if (text !== null) downloadText(kind === 'newer' ? 'taranto2127-partita-piu-nuova.json' : 'taranto2127-partita-rovinata.json', text);
            }}
            onNewGame={() => open('confirm-new')}
            onPlaces={() => open('places')}
            onFullscreen={fullscreenAction()}
            onCredits={() => open('credits')}
          />
        );
      case 'credits':
        return <Credits titleId={titleId} onClose={close} />;
      case 'places':
        return <PlaceList places={places} titleId={titleId} onSelect={showPlace} onClose={close} />;
      case 'place':
        if (place === undefined) return null;
        // Si costruisce solo sulla città nuova, finché Michele non decide il cambio di mappa.
        if (!newCity) return <PlaceCard place={place} titleId={titleId} onClose={close} />;
        return (
          <PlaceCard
            place={place}
            titleId={titleId}
            onClose={close}
            onShow={() => map.current?.focus(place.id)}
            status={place.kind === 'lot' ? lotStatus(state, place.id, lotLook(state, place.id)) : undefined}
          >
            {place.kind === 'lot' && (
              <LotWorks state={state} content={content} lotId={place.id} onBuild={() => open('build')} onSkip={() => open('build-skip')} onStop={() => open('build-stop')} />
            )}
          </PlaceCard>
        );
      case 'build':
        return place === undefined ? null : (
          <CompareWindow
            state={state}
            content={content}
            lotId={place.id}
            lotName={place.name}
            titleId={titleId}
            onClose={close}
            onChoose={(chosen) => {
              setPath(chosen);
              open('build-plan');
            }}
          />
        );
      case 'build-plan':
        return place === undefined ? null : <PlanWindow state={state} content={content} lotId={place.id} lotName={place.name} path={path} titleId={titleId} onClose={close} onAct={actOnLot} />;
      case 'build-skip':
        return place === undefined ? null : <SkipWindow state={state} content={content} lotId={place.id} titleId={titleId} onClose={close} onAct={actOnLot} />;
      case 'build-stop':
        return place === undefined ? null : <StopWindow state={state} content={content} lotId={place.id} titleId={titleId} onClose={close} onAct={actOnLot} />;
      case 'confirm-new':
        return (
          <Confirm id={layer.id} title={T.confirmNew.title} yes={T.confirmNew.yes} onYes={startNewGame} onNo={close}>
            <p>{required === 'newer-save' ? T.newer.confirm : T.confirmNew.body}</p>
          </Confirm>
        );
      case 'confirm-import':
        return (
          <Confirm id={layer.id} title={T.confirmImport.title} yes={T.confirmImport.yes} onYes={importGame} onNo={close}>
            <p>{T.confirmImport.body}</p>
          </Confirm>
        );
      case 'newer-save':
        return (
          <div data-testid="partita-futura">
            <LayerTitle id={titleId} title={T.newer.title} />
            <p>{T.newer.body}</p>
            {newerFailed && <p role="alert">{T.newer.failed}</p>}
            <div className="layer-buttons">
              <button type="button" className="primary" onClick={() => window.location.reload()} data-testid="ricarica">
                {T.newer.reload}
              </button>
              <button type="button" onClick={() => open('confirm-new')} data-testid="nuova-dalla-futura">
                {T.menu.newGame}
              </button>
            </div>
          </div>
        );
      case 'other-tab':
        return (
          <div data-testid="altra-scheda">
            <LayerTitle id={titleId} title={T.otherTab.title} />
            <p>{T.otherTab.body}</p>
            <div className="layer-buttons">
              <button type="button" className="primary" onClick={() => session.continueHere()} data-testid="continua-qui">
                {T.otherTab.here}
              </button>
            </div>
          </div>
        );
      case 'ended':
        return <EndWindow state={state} titleId={titleId} onNewGame={() => open('confirm-new')} onMenu={openMenu} />;
      case 'dilemma':
        return (
          <DilemmaWindow
            key={requiredKey}
            state={state}
            content={content}
            titleId={titleId}
            onAnswer={(dilemmaId, optionId) => session.act({ kind: 'answer-dilemma', dilemmaId, optionId }).ok}
            onMenu={openMenu}
          />
        );
      default:
        return null;
    }
  };

  useEffect(() => {
    map.current?.select(stack.some((l) => l.id === 'place') ? placeId : null);
  }, [stack, placeId]);

  const portrait = clock.holds.includes('portrait');
  // I tasti della telecamera tacciono sotto il caricamento, l'avviso di girare il telefono e le finestre che fermano la mappa.
  const keyboard = !loading && !portrait && !isModal(layers);
  const mapReady = steps.has('city-built');
  useEffect(() => map.current?.setKeyboard(keyboard), [keyboard, mapReady]);
  if (failure !== null) return <MapFailure reason={failure} />;
  return (
    <>
      <LayerHost layers={layers} blocked={portrait} onDismiss={close} render={render}>
        <div ref={covered} className="layer-base">
          <main className="stage">
            {newCity ? (
              <NewCityMap state={state} controls={map} lotNames={lotNames} onStep={onStep} onFailure={onFailure} onSelect={onSelect} onTapEmpty={onTapEmpty} />
            ) : (
              <CityMap state={state} controls={map} onStep={onStep} onFailure={onFailure} onSelect={onSelect} onTapEmpty={onTapEmpty} />
            )}
          </main>
          <TopBar view={view} secondsPerYear={content.pace.secondsPerYear} onMenu={openMenu} onPlaces={() => open('places')} />
          <SpeedControls speed={clock.speed} onChange={(speed) => session.setSpeed(speed)} />
          <NoticeBar notice={view.notice} onClose={() => session.dismissNotice()} />
          <p className="map-footer" data-hud>
            <span className="preview-badge">{T.preview}</span>
          </p>
        </div>
        {loading && (
          <LoadingScreen progress={progressOf(steps)} resumeYear={view.resumed ? yearOfTurn(state.turn) : null} onStart={() => session.release('loading')} />
        )}
      </LayerHost>
      {measuring && !loading && <MeasurePanel map={map} readySeconds={readySeconds} />}
      {portrait && <PortraitNotice />}
    </>
  );
}
