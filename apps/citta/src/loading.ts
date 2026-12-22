/** I passaggi del caricamento, nell'ordine in cui finiscono davvero. */
export const LOAD_STEPS = ['code', 'map-code', 'city-built', 'first-frame'] as const;
export type LoadStep = (typeof LOAD_STEPS)[number];

/** A che punto è la barra dopo ogni passaggio. */
const PERCENT: Record<LoadStep, number> = { code: 10, 'map-code': 45, 'city-built': 90, 'first-frame': 100 };

/** Quanto è avanzato il caricamento, da 0 a 100: conta solo i passaggi finiti, in ordine. */
export function progressOf(done: ReadonlySet<LoadStep>): number {
  let percent = 0;
  for (const step of LOAD_STEPS) {
    if (!done.has(step)) break;
    percent = PERCENT[step];
  }
  return percent;
}
