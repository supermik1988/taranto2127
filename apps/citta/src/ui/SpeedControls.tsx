import type { Speed } from '../clock.js';
import { T } from '../texts.js';

const ICONS: Record<Speed, string> = {
  0: 'M7 5h3v14H7zM14 5h3v14h-3z',
  1: 'M8 5l11 7-11 7z',
  2: 'M4 5l8 7-8 7zM12 5l8 7-8 7z',
};

/** Pausa, velocità normale e doppia: si distinguono per icona, testo e pressione, non per il colore. */
export function SpeedControls({ speed, onChange }: { speed: Speed; onChange: (speed: Speed) => void }) {
  return (
    <div className="hud hud-speed" data-hud role="group" aria-label={T.time}>
      {([0, 1, 2] as const).map((s) => (
        <button
          key={s}
          type="button"
          className="icon-button filled"
          aria-label={T.speed[s]}
          aria-pressed={s === speed}
          onClick={() => onChange(s)}
          data-testid={`velocita-${s}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={ICONS[s]} />
          </svg>
        </button>
      ))}
    </div>
  );
}
