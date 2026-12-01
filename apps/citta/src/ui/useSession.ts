import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Session, SessionView } from '../session.js';
import { bindBrowser } from './browser.js';

/** La vista della sessione, aggiornata solo quando cambia; collega anche il browser. */
export function useSession(session: Session): SessionView {
  useEffect(() => bindBrowser(session, window), [session]);
  const subscribe = useCallback((listener: () => void) => session.subscribe(listener), [session]);
  const getView = useCallback(() => session.getView(), [session]);
  return useSyncExternalStore(subscribe, getView, getView);
}
