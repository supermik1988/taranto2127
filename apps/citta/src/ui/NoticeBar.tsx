import type { Notice } from '../session.js';
import { T } from '../texts.js';

/** Un avviso della sessione, che il giocatore può chiudere. */
export function NoticeBar({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (notice === null) return null;
  return (
    <div className="notice-bar" role="status" data-testid={`avviso-${notice}`}>
      <span className="notice-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16.5v.5" />
        </svg>
      </span>
      <p>{T.notices[notice]}</p>
      <button type="button" className="icon-button close-button" aria-label={T.close} onClick={onClose} data-testid="chiudi-avviso">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
