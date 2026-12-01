import { useEffect, useRef } from 'react';
import { T } from '../texts.js';

/** L'immagine della città, il nome del gioco, la barra e, alla fine, il pulsante per cominciare. */
export function LoadingScreen({ progress, resumeYear, onStart }: { progress: number; resumeYear: number | null; onStart: () => void }) {
  const ready = progress >= 100;
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ready) start.current?.focus({ preventScroll: true });
  }, [ready]);
  return (
    <div className="loading" data-testid="caricamento">
      <img className="loading-image" src="./caricamento.webp" alt="" />
      <div className="loading-panel">
        <h1>{T.title}</h1>
        {ready ? (
          <button ref={start} type="button" className="primary" onClick={onStart} data-testid="inizia">
            {resumeYear === null ? T.loading.start : T.loading.resume(resumeYear)}
          </button>
        ) : (
          <div className="loading-bar" role="progressbar" aria-label={T.loading.bar} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <span style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

/** La mappa non si può mostrare: mai una pagina bianca. */
export function MapFailure({ reason }: { reason: string }) {
  return (
    <div className="failure" role="alert" data-testid="mappa-guasta">
      <h1>{T.mapFailure.title}</h1>
      <p>{T.mapFailure.body}</p>
      <p>
        {T.mapFailure.reason} <code>{reason}</code>
      </p>
      <p className="failure-buttons">
        <button type="button" onClick={() => window.location.reload()} data-testid="mappa-riprova">
          {T.mapFailure.retry}
        </button>
      </p>
    </div>
  );
}
