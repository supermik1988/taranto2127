/** I collegamenti tra la sessione e il browser: tempo, orientamento, secondo piano, altre schede. */
import type { Session } from '../session.js';

/** La parte di `window` che serve qui: nelle prove è finta. */
export type BrowserWindow = Pick<
  Window,
  'addEventListener' | 'removeEventListener' | 'matchMedia' | 'requestAnimationFrame' | 'cancelAnimationFrame'
> & { document: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'> };

/** Collega la sessione al browser. Restituisce la funzione che scollega tutto. */
export function bindBrowser(session: Session, win: BrowserWindow): () => void {
  // Il tempo: un solo ciclo. La prima immagine serve solo a sapere da quando contare.
  let last: number | null = null;
  let frame = 0;
  const loop = (now: number) => {
    if (last !== null) session.tick(now - last);
    last = now;
    frame = win.requestAnimationFrame(loop);
  };
  frame = win.requestAnimationFrame(loop);

  // In verticale ci si ferma solo dove si gioca con il dito: una finestra stretta al computer va bene.
  const portrait = win.matchMedia('(orientation: portrait)');
  const coarse = win.matchMedia('(pointer: coarse)');
  const onOrientation = () => (portrait.matches && coarse.matches ? session.hold('portrait') : session.release('portrait'));
  portrait.addEventListener('change', onOrientation);
  coarse.addEventListener('change', onOrientation);
  onOrientation();

  const onVisibility = () => {
    if (win.document.visibilityState === 'hidden') {
      session.hold('hidden');
      session.saveNow();
    } else {
      // Il tempo passato in secondo piano non è gioco: si ricomincia a contare da qui.
      last = null;
      session.release('hidden');
    }
  };
  win.document.addEventListener('visibilitychange', onVisibility);
  if (win.document.visibilityState === 'hidden') session.hold('hidden');

  const onPageHide = () => session.saveNow();
  win.addEventListener('pagehide', onPageHide);

  const onStorage = (e: StorageEvent) => session.onStorage(e.key);
  win.addEventListener('storage', onStorage);

  return () => {
    win.cancelAnimationFrame(frame);
    portrait.removeEventListener('change', onOrientation);
    coarse.removeEventListener('change', onOrientation);
    win.document.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pagehide', onPageHide);
    win.removeEventListener('storage', onStorage);
  };
}
