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
  onCredits,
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
  onCredits: () => void;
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
        <button type="button" onClick={onCredits} data-testid="crediti">
          {T.menu.credits}
        </button>
        <button type="button" className="primary" onClick={onNewGame} data-testid="nuova-partita">
          {T.menu.newGame}
        </button>
      </div>
    </div>
  );
}

/** Chi ha fatto cosa: la mappa con la sua licenza (regole di OpenStreetMap), le immagini, i caratteri. */
export function Credits({ titleId, onClose }: { titleId: string; onClose: () => void }) {
  return (
    <div data-testid="finestra-crediti">
      <LayerTitle id={titleId} title={T.credits.title} onClose={onClose} />
      <ul className="credits-list">
        <li>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            {T.credits.map}
          </a>
        </li>
        <li>{T.credits.satellite}</li>
        <li>{T.credits.terrain}</li>
        <li>{T.credits.images}</li>
        <li>{T.credits.fonts}</li>
      </ul>
    </div>
  );
}
