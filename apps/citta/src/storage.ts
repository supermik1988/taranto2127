/**
 * Le chiavi del nuovo gioco nell'archivio del browser. Il prefisso non comincia con
 * «taranto2127:»: il gioco attuale sta sullo stesso indirizzo e il suo «Riparti da
 * zero» cancella tutte le chiavi che cominciano così.
 */
export const STORAGE_PREFIX = 'taranto2127-citta:';

/** Cancella solo i dati del nuovo gioco. */
export function clearGameData(store: Pick<Storage, 'length' | 'key' | 'removeItem'>): void {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key !== null && key.startsWith(STORAGE_PREFIX)) keys.push(key);
  }
  for (const key of keys) store.removeItem(key);
}

/** L'archivio del browser, o null dove è vietato (per esempio in certe finestre private). */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
