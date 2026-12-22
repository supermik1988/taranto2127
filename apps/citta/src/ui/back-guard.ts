/**
 * Il tasto Indietro chiude la finestra in cima invece di uscire dal gioco. Finché c'è
 * una finestra aperta, nella cronologia c'è una voce in più: Indietro la consuma. Se
 * la finestra si chiude in altro modo, la voce si toglie con un ritorno nostro.
 */
export class BackGuard {
  /** C'è una nostra voce in cima alla cronologia. */
  private armed = false;
  /** Un ritorno nostro è partito e non è ancora avvenuto. */
  private returning = false;
  private open = false;

  constructor(private readonly history: { pushState: (data: unknown, unused: string) => void; back: () => void }) {}

  /** Da chiamare quando cambia se c'è almeno una finestra aperta. */
  sync(open: boolean): void {
    this.open = open;
    // Durante un ritorno si aspetta: una voce aggiunta adesso verrebbe cancellata.
    if (this.returning || open === this.armed) return;
    if (open) {
      this.armed = true;
      this.history.pushState({ layer: true }, '');
    } else {
      this.armed = false;
      this.returning = true;
      this.history.back();
    }
  }

  /** Da chiamare a ogni `popstate`. true se il giocatore ha premuto Indietro con una finestra aperta. */
  popped(): boolean {
    if (this.returning) {
      this.returning = false;
      this.sync(this.open);
      return false;
    }
    const byPlayer = this.armed;
    this.armed = false;
    return byPlayer;
  }
}
