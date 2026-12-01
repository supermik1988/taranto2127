import { yearOfTurn } from '@taranto2127/sim';
import type { SaveStatus, SessionView } from '../session.js';
import { T } from '../texts.js';

/** Un segno diverso per ogni stato del salvataggio: il colore non basta. */
const SAVE_ICONS: Record<SaveStatus, string> = {
  saved: 'M5 12l5 5 9-10',
  failed: 'M12 5v9M12 18v1',
  off: 'M6 6l12 12M18 6L6 18',
};

/** In alto a sinistra: anno, fondi e salvataggio. In alto a destra: il menu. */
export function TopBar({ view, secondsPerYear, onMenu }: { view: SessionView; secondsPerYear: number; onMenu: () => void }) {
  const { state, clock, saveStatus } = view;
  const year = yearOfTurn(state.turn);
  const percent = Math.min(100, Math.floor((clock.elapsedMs / (secondsPerYear * 1000)) * 100));
  return (
    <>
      <div className="hud hud-status" data-hud data-testid="barra">
        <div className="hud-year">
          <strong data-testid="anno">{year}</strong>
          <div className="year-track" role="progressbar" aria-label={T.top.yearProgress(year)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
        <span className="hud-funds" title={T.top.funds} data-testid="fondi">
          <span className="visually-hidden">{T.top.funds}: </span>
          {`${Math.round(state.economy.funds.own).toLocaleString('it-IT')} ${T.top.millions}`}
        </span>
        <span className={`hud-save ${saveStatus}`} role="img" aria-label={T.top.save[saveStatus]} title={T.top.save[saveStatus]} data-testid="salvataggio">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={SAVE_ICONS[saveStatus]} />
          </svg>
        </span>
      </div>
      <button type="button" className="hud hud-menu icon-button" data-hud aria-label={T.openMenu} onClick={onMenu} data-testid="apri-menu">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
    </>
  );
}
