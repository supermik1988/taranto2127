/**
 * Risoluzione che si adatta (C5): il limite della città nuova è la scheda video, e il suo lavoro
 * cresce con i pixel. Se la mappa resta sotto le 30 immagini al secondo si disegnano meno pixel, un
 * gradino alla volta; se c'è margine per un po' si risale. Ogni volta che una risalita si rivela
 * sbagliata si aspetta il doppio prima di riprovare: la nitidezza non cambia di continuo, ma un
 * rallentamento passeggero (un altro programma sulla stessa scheda) non la abbassa per sempre.
 */
export interface QualityRules {
  /** Quota della risoluzione piena per gradino, dal migliore al più leggero. */
  steps: readonly number[];
  /** Oltre questi millisecondi per immagine (mediana) si scende. */
  slowMs: number;
  /** Sotto questi millisecondi c'è margine per risalire. */
  fastMs: number;
  /** Immagini per ogni giudizio. */
  window: number;
  /** Giudizi buoni di fila prima di risalire, la prima volta. */
  patience: number;
  /** Giudizi senza lentezza dopo una risalita perché si consideri riuscita: l'attesa torna quella di partenza. */
  settled: number;
  /** Pause più lunghe di così non sono lentezza: scheda nascosta, computer sospeso. */
  ignoreMs: number;
}

export const QUALITY_RULES: QualityRules = { steps: [1, 0.85, 0.7, 0.55], slowMs: 33.4, fastMs: 20, window: 45, patience: 8, settled: 20, ignoreMs: 1000 };

export class AdaptiveQuality {
  private step = 0;
  /** Giudizi buoni che servono ora per risalire: raddoppiano a ogni risalita sbagliata. */
  private wait: number;
  private climbed = false;
  /** Giudizi senza lentezza dall'ultima risalita. */
  private held = 0;
  private times: number[] = [];
  private good = 0;

  constructor(private readonly rules: QualityRules = QUALITY_RULES) {
    this.wait = rules.patience;
  }

  /** Quota della risoluzione piena da usare ora. */
  get scale(): number {
    return this.rules.steps[this.step]!;
  }

  /** Il tempo di un'immagine. Vero se la risoluzione cambia. Le immagini in cui si costruisce non contano. */
  add(ms: number, building: boolean): boolean {
    if (building || ms > this.rules.ignoreMs) {
      this.times = [];
      return false;
    }
    this.times.push(ms);
    if (this.times.length < this.rules.window) return false;
    const median = this.times.sort((a, b) => a - b)[this.times.length >> 1]!;
    this.times = [];
    if (median > this.rules.slowMs) {
      this.good = 0;
      if (this.step === this.rules.steps.length - 1) return false;
      if (this.climbed) this.wait *= 2;
      this.climbed = false;
      this.step += 1;
      return true;
    }
    if (this.climbed && ++this.held >= this.rules.settled) {
      this.climbed = false;
      this.wait = this.rules.patience;
    }
    this.good = median < this.rules.fastMs ? this.good + 1 : 0;
    if (this.good < this.wait || this.step === 0) return false;
    this.good = 0;
    this.climbed = true;
    this.held = 0;
    this.step -= 1;
    return true;
  }
}
