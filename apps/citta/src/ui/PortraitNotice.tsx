import { T } from '../texts.js';

/** Copre tutto quando il telefono è in verticale: la partita resta in pausa, com'è. */
export function PortraitNotice() {
  return (
    <div className="portrait-notice" role="alert" data-testid="gira-telefono">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <rect x="16" y="6" width="16" height="28" rx="3" />
        <path d="M8 30a16 16 0 0 0 16 12M8 30l-4 5M8 30l5 4" />
      </svg>
      <h2>{T.portrait.title}</h2>
      <p>{T.portrait.body}</p>
    </div>
  );
}
