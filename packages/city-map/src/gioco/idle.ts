/**
 * Il ritmo a riposo (C5). A telecamera ferma si muovono solo onde e auto: 30 immagini al secondo
 * bastano, e la scheda video lavora la metà. Appena la vista si muove, o c'è da costruire, si torna
 * al ritmo pieno dello schermo.
 */
export interface IdleRules {
  /** Dopo tanti millisecondi di quiete si rallenta. */
  afterMs: number;
  /** Distanza minima tra due immagini a riposo; un po' meno di 1/30, perché lo schermo non è puntuale. */
  gapMs: number;
}

export const IDLE_RULES: IdleRules = { afterMs: 1500, gapMs: 30 };

export class IdlePace {
  private busyAt = -Infinity;
  private drawnAt = -Infinity;

  constructor(private readonly rules: IdleRules = IDLE_RULES) {}

  /** Qualcosa si muove o si costruisce, o qualcuno tocca i comandi. */
  busy(now: number): void {
    this.busyAt = now;
  }

  resting(now: number): boolean {
    return now - this.busyAt > this.rules.afterMs;
  }

  /** Vero se a questo richiamo dello schermo si disegna. */
  shouldDraw(now: number): boolean {
    if (this.resting(now) && now - this.drawnAt < this.rules.gapMs) return false;
    this.drawnAt = now;
    return true;
  }
}
