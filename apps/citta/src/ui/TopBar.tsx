import { yearOfTurn } from '@taranto2127/sim';
import type { SaveStatus, SessionView } from '../session.js';
import { T } from '../texts.js';

/** Un segno diverso per ogni stato del salvataggio: il colore non basta. */
const SAVE_ICONS: Record<SaveStatus, string> = {
  saved: 'M5 12l5 5 9-10',
  failed: 'M12 5v9M12 18v1',
  off: 'M6 6l12 12M18 6L6 18',
};

/** L'ingranaggio delle opzioni: otto denti calcolati una volta sola. */
const GEAR = (() => {
  const points: string[] = [];
  for (let i = 0; i < 32; i++) {
    const r = i % 4 < 2 ? 9.5 : 7;
    const a = ((i + 0.5) * Math.PI) / 16;
    points.push(`${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${points.join('L')}Z`;
})();

/** L'icona d'oro che sporge a sinistra di ogni capsula. */
function PillIcon({ d }: { d: string }) {
  return (
    <span className="pill-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d={d} />
      </svg>
    </span>
  );
}

/** In alto a sinistra: anno, fondi e salvataggio. In alto a destra: il menu e i luoghi. */
export function TopBar({ view, secondsPerYear, onMenu, onPlaces }: { view: SessionView; secondsPerYear: number; onMenu: () => void; onPlaces: () => void }) {
  const { state, clock, saveStatus } = view;
  const year = yearOfTurn(state.turn);
  const percent = Math.min(100, Math.floor((clock.elapsedMs / (secondsPerYear * 1000)) * 100));
  return (
    <>
      <div className="hud hud-status" data-hud data-testid="barra">
        <div className="pill hud-year">
          <PillIcon d="M5 7h14v12H5zM5 11h14M9 4v4M15 4v4" />
          <strong data-testid="anno">{year}</strong>
          <div className="year-track" role="progressbar" aria-label={T.top.yearProgress(year)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
        <span className="pill hud-funds" title={T.top.funds} data-testid="fondi">
          <PillIcon d="M16 7.5a5.5 5.5 0 1 0 0 9M5 10.5h8M5 13.5h8" />
          <span className="visually-hidden">{T.top.funds}: </span>
          {`${Math.round(state.economy.funds.own).toLocaleString('it-IT')} ${T.top.millions}`}
        </span>
        <span className={`hud-save ${saveStatus}`} role="img" aria-label={T.top.save[saveStatus]} title={T.top.save[saveStatus]} data-testid="salvataggio">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={SAVE_ICONS[saveStatus]} />
          </svg>
        </span>
      </div>
      <button type="button" className="hud hud-menu hud-tool" data-hud aria-label={T.openMenu} onClick={onMenu} data-testid="apri-menu">
        <span className="round" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d={GEAR} />
            <circle cx="12" cy="12" r="2.8" />
          </svg>
        </span>
        <span className="hud-label" aria-hidden="true">
          {T.tools.menu}
        </span>
      </button>
      <button type="button" className="hud hud-places hud-tool" data-hud aria-label={T.openPlaces} onClick={onPlaces} data-testid="apri-luoghi">
        <span className="round" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2zM9 4.5v13M15 6.5v13" />
          </svg>
        </span>
        <span className="hud-label" aria-hidden="true">
          {T.tools.places}
        </span>
      </button>
    </>
  );
}
