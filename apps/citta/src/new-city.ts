/** Il gioco sulla città nuova (T2a): l'interruttore e il testo delle etichette dei lotti. */
import type { LotLook } from '@taranto2127/city-map/looks';
import type { GameState } from '@taranto2127/sim';
import { T } from './texts.js';

/** `?citta=nuova` apre la partita sulla città nuova. Senza, resta la mappa di oggi. */
export function wantsNewCity(search: string): boolean {
  return new URLSearchParams(search).get('citta') === 'nuova';
}

/** Che cosa succede in un lotto, in due parole: la fase del progetto in corso, altrimenti il suo aspetto. */
export function lotNote(state: GameState, lotId: string, look: LotLook): string {
  const project = state.projects.find((p) => p.lotId === lotId && p.phase !== 'operating' && p.phase !== 'cancelled');
  if (project !== undefined && project.phase !== 'operating' && project.phase !== 'cancelled') return T.lots.phases[project.phase];
  return T.lots.looks[look];
}
