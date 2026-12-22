/**
 * Il pannello di misura (`?misura=1`): serve a Michele per confermare sul suo telefono i
 * limiti del documento di progetto. Si calcola tutto qui e non si manda niente a nessuno.
 */
import { percentile95 } from '@taranto2127/city-map/iso/livelli';

/** Sotto questo numero di immagini una media non dice niente. */
const MIN_FRAMES = 30;

/** Immagini al secondo (media) e 95° percentile del tempo di un'immagine, in millisecondi. */
export function summarizeFrames(timesMs: readonly number[]): { fps: number; p95Ms: number } | null {
  if (timesMs.length < MIN_FRAMES) return null;
  const mean = timesMs.reduce((a, b) => a + b, 0) / timesMs.length;
  return { fps: 1000 / mean, p95Ms: percentile95(timesMs) };
}

/** Byte scaricati davvero: ciò che arriva dalla memoria del browser vale 0. */
export function downloadedBytes(entries: readonly { transferSize?: number }[]): number {
  return entries.reduce((sum, entry) => sum + (entry.transferSize ?? 0), 0);
}

export function wantsMeasure(search: string): boolean {
  return new URLSearchParams(search).get('misura') === '1';
}

/** Nome e versione del browser, e il sistema: nient'altro. */
export function browserName(ua: string): string {
  const known: [RegExp, string][] = [
    [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'],
    [/EdgA?\/([\d.]+)/, 'Edge'],
    [/OPR\/([\d.]+)/, 'Opera'],
    [/Firefox\/([\d.]+)/, 'Firefox'],
    [/CriOS\/([\d.]+)/, 'Chrome per iOS'],
    [/Chrome\/([\d.]+)/, 'Chrome'],
    [/Version\/([\d.]+).*Safari/, 'Safari'],
  ];
  const system = /Android/.test(ua) ? ' (Android)' : /iPhone|iPad/.test(ua) ? ' (iOS)' : '';
  for (const [pattern, name] of known) {
    const match = pattern.exec(ua);
    if (match !== null) return `${name} ${match[1]!.split('.').slice(0, 2).join('.')}${system}`;
  }
  return 'sconosciuto';
}
