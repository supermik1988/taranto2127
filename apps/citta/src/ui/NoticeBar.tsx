import type { Notice } from '../session.js';
import { T } from '../texts.js';

/** Un avviso della sessione, che il giocatore può chiudere. */
export function NoticeBar({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (notice === null) return null;
  return (
    <div className="notice-bar" role="status" data-testid={`avviso-${notice}`}>
      <p>{T.notices[notice]}</p>
      <button type="button" className="icon-button" aria-label={T.close} onClick={onClose} data-testid="chiudi-avviso">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
