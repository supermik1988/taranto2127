/**
 * Mai una pagina bianca: se qualcosa si rompe, il giocatore vede che cosa è successo
 * e può riprovare o ripartire da zero. La sentinella di index.html copre ciò che si
 * rompe prima di React; ErrorBoundary copre il resto.
 */
import { Component, type ReactNode } from 'react';
import { browserStorage, clearGameData } from './storage.js';
import { T } from './texts.js';

export { STORAGE_PREFIX, clearGameData } from './storage.js';

declare const __GAME_VERSION__: string | undefined;
/** Versione del gioco (commit e giorno): la imposta vite.config.ts. Nelle prove vale «sviluppo». */
export const GAME_VERSION: string = typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : 'sviluppo';

/**
 * Il gioco è partito: la sentinella di index.html non deve più intervenire e, se con una
 * rete lenta ha già mostrato il suo messaggio, lo si toglie: il gioco funziona.
 */
export function markStarted(
  page: { getElementById(id: string): { remove(): void } | null } = document,
  win: { __taranto2127CittaStarted?: boolean } = window as Window & { __taranto2127CittaStarted?: boolean },
): void {
  win.__taranto2127CittaStarted = true;
  page.getElementById('sentinella')?.remove();
}

function startOver(): void {
  if (!window.confirm(T.failure.confirm)) return;
  const store = browserStorage();
  try {
    if (store !== null) clearGameData(store);
  } catch {
    // archivio non disponibile: niente da cancellare
  }
  window.location.replace(window.location.pathname);
}

export function FailureMessage({ error }: { error: string }) {
  return (
    <div className="failure" role="alert" data-testid="messaggio-guasto">
      <h1>{T.failure.title}</h1>
      <p>{T.failure.body}</p>
      <p>
        {T.failure.error} <code>{error}</code>
      </p>
      <p className="failure-buttons">
        <button type="button" onClick={() => window.location.reload()} data-testid="guasto-riprova">
          {T.failure.retry}
        </button>
        <button type="button" onClick={startOver} data-testid="guasto-riparti">
          {T.failure.startOver}
        </button>
      </p>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  override state = { error: null as string | null };

  static getDerivedStateFromError(e: unknown): { error: string } {
    return { error: e instanceof Error ? e.message : String(e) };
  }

  override componentDidCatch(): void {
    // Il messaggio è visibile: la sentinella non deve sovrapporne un altro.
    markStarted();
  }

  override render(): ReactNode {
    return this.state.error === null ? this.props.children : <FailureMessage error={this.state.error} />;
  }
}
