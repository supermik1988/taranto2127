/**
 * Quando ridisegnare la mappa delle ombre (C5). Il sole è fermo e le auto non fanno ombra: la mappa
 * già disegnata resta giusta finché il riquadro copre la vista. Ridisegnarla a ogni immagine
 * costava quanto un'altra passata di edifici, alberi e palme, anche con la telecamera ferma.
 */
export interface ShadowView {
  /** Centro del riquadro lungo i due assi della luce, in metri. */
  right: number;
  up: number;
  /** Mezzo lato che la vista chiede, in metri. */
  half: number;
  /** Riassunto di ciò che fa ombra: se cambia, la mappa si ridisegna. */
  content: string;
  moving: boolean;
  /** Vista lontana: gli edifici non fanno ombra e il suolo non la cerca. */
  far: boolean;
  /** Tempo in millisecondi. */
  now: number;
}

export interface ShadowRules {
  /** Il riquadro si disegna più grande della vista di questa quota: è lo spazio per spostarsi. */
  margin: number;
  /** In movimento la mappa si rifà almeno ogni tanti millisecondi: gli alberi lontani si diradano. */
  everyMs: number;
  /** Il riquadro si rimpicciolisce quando è più grande della vista di tante volte. */
  largest: number;
}

export const SHADOW_RULES: ShadowRules = { margin: 0.2, everyMs: 800, largest: 1.5 };

export class ShadowSchedule {
  /** Mezzo lato del riquadro disegnato. */
  half = 0;
  private right = 0;
  private up = 0;
  private content = '';
  private at = -Infinity;
  /** La telecamera si è mossa da quando è stata disegnata: va rifatta quando si ferma. */
  private rough = false;
  private stale = true;
  private far = false;

  constructor(private readonly rules: ShadowRules = SHADOW_RULES) {}

  /** La prossima richiesta ridisegna comunque (grafica riattivata, diagnosi). */
  invalidate(): void {
    this.stale = true;
  }

  /** Vero se va ridisegnata adesso: in quel caso registra il nuovo riquadro in `half`. */
  request(v: ShadowView): boolean {
    // La vista sta tutta nel riquadro disegnato, e il riquadro non è troppo grande (ombre a blocchi).
    const away = Math.max(Math.abs(v.right - this.right), Math.abs(v.up - this.up));
    const covered = away + v.half <= this.half && this.half <= v.half * this.rules.largest;
    const due = v.moving ? v.now - this.at >= this.rules.everyMs : this.rough;
    // Da lontano una volta sola, per togliere le ombre della vista vicina; tornando vicino si rifanno.
    if (!this.stale && v.far && this.far) return false;
    if (!this.stale && v.far === this.far && covered && v.content === this.content && !due) {
      this.rough ||= v.moving;
      return false;
    }
    this.stale = false;
    this.far = v.far;
    this.half = v.half * (1 + this.rules.margin);
    this.right = v.right;
    this.up = v.up;
    this.content = v.content;
    this.at = v.now;
    this.rough = v.moving;
    return true;
  }
}
