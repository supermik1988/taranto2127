/**
 * Il telefono può sospendere la grafica in secondo piano; di solito la riattiva da solo. Il tempo si
 * conta solo con la pagina visibile: in secondo piano è normale che resti sospesa.
 */

/** Quanto si aspetta che il browser riattivi la grafica, prima di dire che la mappa non va. */
const CONTEXT_WAIT_MS = 5000;

/** Sorveglia la grafica di una tela. Restituisce come smettere. */
export function watchContext(canvas: HTMLCanvasElement, { onGone, onBack }: { onGone: () => void; onBack?: () => void }): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lost = false;
  const watch = () => {
    clearTimeout(timer);
    if (lost && document.visibilityState === 'visible') timer = setTimeout(onGone, CONTEXT_WAIT_MS);
  };
  const onLost = (e: Event) => {
    e.preventDefault(); // senza, il browser non prova a riattivarla
    lost = true;
    watch();
  };
  const onRestored = () => {
    lost = false;
    watch();
    onBack?.();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', watch);
  return () => {
    clearTimeout(timer);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    document.removeEventListener('visibilitychange', watch);
  };
}
