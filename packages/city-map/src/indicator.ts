/** Indicatori dei quartieri sulla mappa e colore dei loro valori. */
export type MapIndicator = 'airQuality' | 'health' | 'trust' | 'tension';

/** Colore di un valore da 0 a 100: ocra = male, verde acqua = bene. Per la tensione la scala si inverte. */
export function indicatorColor(value: number, indicator: MapIndicator): string {
  const good = indicator === 'tension' ? 100 - value : value;
  const t = Math.max(0, Math.min(1, good / 100));
  const bad = [190, 92, 38];
  const mid = [238, 196, 92];
  const ok = [52, 136, 116];
  const mix = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i]! - x) * k));
  const [r, g, b] = t < 0.5 ? mix(bad, mid, t * 2) : mix(mid, ok, (t - 0.5) * 2);
  return `rgb(${r}, ${g}, ${b})`;
}
