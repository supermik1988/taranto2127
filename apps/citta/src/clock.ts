/**
 * L'orologio del gioco: quanto manca alla fine dell'anno, a che velocità si va e che
 * cosa lo tiene fermo. Puro: il tempo arriva da fuori. Non calcola i turni, dice solo
 * quando chiudere l'anno. Se non cambia niente, restituisce lo stesso oggetto.
 */

/** 0 è la pausa scelta dal giocatore; 1 la velocità normale; 2 quella doppia. */
export type Speed = 0 | 1 | 2;

/** Che cosa tiene fermo il tempo, oltre alla pausa. */
export type HoldReason = 'loading' | 'portrait' | 'hidden' | 'menu' | 'dilemma' | 'ended' | 'other-tab' | 'newer-save';

export interface Clock {
  /** Millisecondi dell'anno in corso già trascorsi, a velocità normale. */
  elapsedMs: number;
  speed: Speed;
  holds: readonly HoldReason[];
}

/**
 * Il passo più lungo che si conta. Dopo una pausa del browser (telefono bloccato,
 * scheda in secondo piano) il primo passo può valere ore: non devono passare anni.
 */
export const MAX_STEP_MS = 1000;

export function createClock(elapsedMs = 0): Clock {
  return { elapsedMs, speed: 1, holds: [] };
}

export function setSpeed(clock: Clock, speed: Speed): Clock {
  return clock.speed === speed ? clock : { ...clock, speed };
}

export function hold(clock: Clock, reason: HoldReason): Clock {
  return clock.holds.includes(reason) ? clock : { ...clock, holds: [...clock.holds, reason] };
}

export function release(clock: Clock, reason: HoldReason): Clock {
  return clock.holds.includes(reason) ? { ...clock, holds: clock.holds.filter((r) => r !== reason) } : clock;
}

export function isRunning(clock: Clock): boolean {
  return clock.speed > 0 && clock.holds.length === 0;
}

/** Fa passare il tempo. Chiude al massimo un anno e conserva il resto per quello dopo. */
export function tick(clock: Clock, deltaMs: number, yearMs: number): { clock: Clock; yearClosed: boolean } {
  // Scritto così, anche un valore non valido (NaN) lascia tutto fermo.
  if (!isRunning(clock) || !(deltaMs > 0)) return { clock, yearClosed: false };
  const elapsedMs = clock.elapsedMs + Math.min(deltaMs, MAX_STEP_MS) * clock.speed;
  const yearClosed = elapsedMs >= yearMs;
  // Il resto non arriva mai a un anno: anche con un valore fuori misura si chiude un anno alla volta.
  return { clock: { ...clock, elapsedMs: yearClosed ? Math.min(elapsedMs - yearMs, yearMs - 1) : elapsedMs }, yearClosed };
}
