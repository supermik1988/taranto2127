import { useEffect, useState, type MutableRefObject } from 'react';
import { GAME_VERSION } from '../boot.js';
import { browserName, downloadedBytes, summarizeFrames } from '../measure.js';
import type { MapControls } from './CityMap.js';

/** Quanto ci ha messo la pagina a offrire «Inizia», in secondi, o null se non l'ha ancora offerto. */
export type ReadySeconds = number | null;

function read(map: MapControls | null, readySeconds: ReadySeconds): string[] {
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const navigation = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const frames = map === null ? null : summarizeFrames(map.scene.tempi());
  const megabytes = downloadedBytes([...navigation, ...resources]) / 1_000_000;
  return [
    frames === null ? 'Immagini: misura in corso' : `Immagini: ${frames.fps.toFixed(0)} al secondo · 95° percentile ${frames.p95Ms.toFixed(1)} ms`,
    `Dettaglio: ${map === null ? '—' : map.scene.livello()}`,
    `Zoom: ${map === null ? '—' : map.scene.info().ppm.toFixed(2)} pixel per metro`,
    `Pronto in: ${readySeconds === null ? '—' : `${readySeconds.toFixed(1)} s`}`,
    `Scaricati in questa apertura: ${megabytes.toFixed(2)} MB`,
    `Schermo: ${innerWidth} × ${innerHeight} · densità ${devicePixelRatio}`,
    `Versione: ${GAME_VERSION} · ${browserName(navigator.userAgent)}`,
  ];
}

/** Solo con ?misura=1. I valori si leggono e basta: per mandarli a Michele si fa una schermata. */
export function MeasurePanel({ map, readySeconds }: { map: MutableRefObject<MapControls | null>; readySeconds: ReadySeconds }) {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    const update = () => {
      setLines(read(map.current, readySeconds));
      // Solo in questo pannello: la verifica legge la mappa (zoom, bordi) come fa con il gioco attuale.
      (window as unknown as { taranto2127Citta?: unknown }).taranto2127Citta = map.current?.scene;
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [map, readySeconds]);
  return (
    <section className="measure" aria-label="Misure" data-testid="misure">
      {lines.map((line) => (
        <p key={line.slice(0, 12)}>{line}</p>
      ))}
      <button type="button" onClick={() => map.current?.scene.azzeraTempi()} data-testid="azzera-misure">
        Azzera
      </button>
    </section>
  );
}
