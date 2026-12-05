import { useRef } from 'react';
import type { AsideKind } from '../save.js';
import { T } from '../texts.js';
import { LayerTitle } from './layers.js';

export function Menu({
  titleId,
  asides,
  message,
  onClose,
  onExport,
  onImportFile,
  onDownloadAside,
  onNewGame,
  onPlaces,
  onFullscreen,
}: {
  titleId: string;
  /** Le partite messe da parte: una riga e un file per ciascuna. */
  asides: readonly AsideKind[];
  /** L'esito di un file che non si è potuto aprire. */
  message: string | null;
  onClose: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onDownloadAside: (kind: AsideKind) => void;
  onNewGame: () => void;
  onPlaces: () => void;
  /** null dove il browser non permette lo schermo intero. */
  onFullscreen: (() => void) | null;
}) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <div data-testid="menu">
      <LayerTitle id={titleId} title={T.menu.title} onClose={onClose} />
      {message !== null && (
        <p role="alert" data-testid="messaggio-menu">
          {message}
        </p>
      )}
      <div className="menu-actions">
        <button type="button" onClick={onPlaces} data-testid="luoghi">
          {T.places.title}
        </button>
        <button type="button" onClick={onExport} data-testid="esporta">
          {T.menu.export}
        </button>
        <button type="button" onClick={() => file.current?.click()} data-testid="importa">
          {T.menu.import}
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = ''; // così si può scegliere di nuovo lo stesso file
            if (chosen !== undefined) onImportFile(chosen);
          }}
          data-testid="importa-file"
        />
        {asides.map((kind) => (
          <button key={kind} type="button" onClick={() => onDownloadAside(kind)} data-testid={`scarica-da-parte-${kind}`}>
            {kind === 'newer' ? T.menu.asideNewer : T.menu.asideDamaged}
          </button>
        ))}
        {onFullscreen !== null && (
          <button type="button" onClick={onFullscreen} data-testid="schermo-intero">
            {T.menu.fullscreen}
          </button>
        )}
        <button type="button" onClick={onNewGame} data-testid="nuova-partita">
          {T.menu.newGame}
        </button>
      </div>
      <p className="credits">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          {T.menu.credits}
        </a>
      </p>
    </div>
  );
}
