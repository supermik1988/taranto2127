import type { LoadedContent } from '@taranto2127/content';
import { yearOfTurn } from '@taranto2127/sim';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { markStarted } from '../boot.js';
import type { Session } from '../session.js';
import { T } from '../texts.js';
import { DilemmaWindow } from './DilemmaWindow.js';
import { downloadText, fullscreenAction } from './device.js';
import { EndWindow } from './EndWindow.js';
import { LayerHost, LayerTitle, closeTop, openLayer, requiredLayer, titleIdOf, type Layer } from './layers.js';
import { Menu } from './Menu.js';
import { NoticeBar } from './NoticeBar.js';
import { PortraitNotice } from './PortraitNotice.js';
import { SpeedControls } from './SpeedControls.js';
import { TopBar } from './TopBar.js';
import { useSession } from './useSession.js';

/** Oltre questa misura un file non è una partita: non si legge nemmeno. */
const MAX_FILE_BYTES = 5_000_000;

type OpenId = 'menu' | 'confirm-new' | 'confirm-import';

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

  useEffect(markStarted, []);
  // Finché non c'è la mappa (Task 7) non c'è niente da caricare.
  useEffect(() => session.release('loading'), [session]);

  // La finestra obbligatoria sta sotto a quelle aperte dal giocatore, così il menu si
  // può aprire anche da lì. Quando ne arriva una nuova, le altre si chiudono.
  const required = requiredLayer(clock.holds);
  const requiredKey = required === 'dilemma' ? `dilemma:${state.openDilemmaId ?? ''}:${state.turn}` : required;
  const base = useMemo<Layer[]>(
    () => (required === null ? [] : [{ id: required, dismissible: false, openedAt: performance.now() }]),
    // requiredKey distingue due dilemmi diversi: ognuno ha il suo tempo di apertura.
    [required, requiredKey],
  );
  useEffect(() => setStack([]), [requiredKey]);
  const layers = [...base, ...stack];

  const menuOpen = stack.length > 0;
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
            hasAside={view.hasAside}
            message={menuMessage}
            onClose={close}
            onExport={() => downloadText(`taranto2127-${yearOfTurn(state.turn)}.json`, session.exportText())}
            onImportFile={(file) => void readFile(file)}
            onDownloadAside={() => session.asideTexts().forEach((text, i) => downloadText(`taranto2127-da-parte-${i + 1}.json`, text))}
            onNewGame={() => open('confirm-new')}
            onFullscreen={fullscreenAction()}
          />
        );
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

  const portrait = clock.holds.includes('portrait');
  return (
    <>
      <LayerHost layers={layers} blocked={portrait} onDismiss={close} render={render}>
        <main className="stage">
          <h1>{T.title}</h1>
        </main>
        <TopBar view={view} secondsPerYear={content.pace.secondsPerYear} onMenu={openMenu} />
        <SpeedControls speed={clock.speed} onChange={(speed) => session.setSpeed(speed)} />
        <NoticeBar notice={view.notice} onClose={() => session.dismissNotice()} />
        <p className="preview-badge" data-hud>
          {T.preview}
        </p>
      </LayerHost>
      {portrait && <PortraitNotice />}
    </>
  );
}
