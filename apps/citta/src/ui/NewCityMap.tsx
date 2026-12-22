/**
 * La città nuova dentro la partita (T2a, `?citta=nuova`). Stesse promesse di `CityMap`: legge lo
 * stato e non lo cambia mai; three.js e la mappa si scaricano a parte.
 */
import type { GameSceneApi } from '@taranto2127/city-map/gioco/scene';
import { useEffect, useRef, useState } from 'react';
import { lotNote } from '../new-city.js';
import { T } from '../texts.js';
import type { CityMapProps } from './CityMap.js';
import { watchContext } from './context-loss.js';
import { measureLines } from './scene-measures.js';

/** La prima inquadratura: lo stabilimento e i Tamburi, da sud-est. */
const FIRST_VIEW = { x: 350, y: 650, distance: 3300, tilt: 0.8, azimuth: 0.45 } as const;
/** Sugli schermi bassi, un po' più da lontano: le etichette non finiscono sotto la barra in alto. */
const FIRST_VIEW_LOW = { ...FIRST_VIEW, distance: 3900 } as const;
const LOW_SCREEN = 430;

const nextPaint = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

const loadModules = async () => {
  const [scene, data, detail, looks] = await Promise.all([
    import('@taranto2127/city-map/gioco/scene'),
    import('@taranto2127/city-map/gioco/data'),
    import('@taranto2127/city-map/gioco/detail'),
    import('@taranto2127/city-map/looks'),
  ]);
  return { ...scene, ...data, ...detail, lotLook: looks.lotLook };
};
type Modules = Awaited<ReturnType<typeof loadModules>>;

export function NewCityMap({ state, controls, lotNames, onStep, onFailure, onSelect, onTapEmpty }: CityMapProps & { lotNames: Readonly<Record<string, string>> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onStep, onFailure, onSelect, onTapEmpty });
  callbacks.current = { onStep, onFailure, onSelect, onTapEmpty };
  const [map, setMap] = useState<{ scene: GameSceneApi; modules: Modules } | null>(null);

  useEffect(() => {
    const surface = canvas.current;
    const layer = labels.current;
    if (surface === null || layer === null) return;
    let cancelled = false;
    let scene: GameSceneApi | null = null;
    const fail = (reason: string) => {
      if (!cancelled) callbacks.current.onFailure(reason);
    };
    const unwatch = watchContext(surface, { onGone: () => fail(T.mapFailure.lost) });

    const start = async () => {
      const modules = await loadModules();
      const data = await modules.loadCityData();
      if (cancelled) return;
      callbacks.current.onStep('map-code');
      await nextPaint(); // la barra si aggiorna prima del lavoro pesante
      if (cancelled) return;
      const built = modules.createGameScene({
        canvas: surface,
        data,
        labels: layer,
        start: surface.clientHeight < LOW_SCREEN ? FIRST_VIEW_LOW : FIRST_VIEW,
        detail: modules.chooseDetail(window.matchMedia('(pointer: coarse)').matches, new URLSearchParams(location.search).get('dettaglio'), modules.gpuName()),
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onTap: (id) => (id === null ? callbacks.current.onTapEmpty() : callbacks.current.onSelect(id)),
        // Anche la scheda di un luogo copre la mappa: è una finestra che lascia usare il resto.
        coveredBy: () => [...document.querySelectorAll<HTMLElement>('[data-hud], .layer-free .layer-panel')].map((el) => el.getBoundingClientRect()),
        onError: (e) => fail(e instanceof Error ? e.message : String(e)),
      });
      scene = built;
      controls.current = {
        focus: (id) => void built.focus(id),
        select: (id) => built.select(id),
        setKeyboard: (on) => built.setKeyboard(on),
        measures: () => ({ times: built.times(), lines: measureLines(built.info()) }),
        resetMeasures: () => built.resetTimes(),
        scene: built,
      };
      callbacks.current.onStep('city-built');
      setMap({ scene: built, modules });
      await nextPaint();
      if (!cancelled) callbacks.current.onStep('first-frame');
    };
    start().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));

    return () => {
      cancelled = true;
      unwatch();
      controls.current = null;
      scene?.dispose();
    };
  }, [controls]);

  // L'aspetto dei lotti viene sempre dallo stato del motore.
  useEffect(() => {
    if (map === null) return;
    const { scene, modules } = map;
    scene.setLots(
      Object.fromEntries(
        state.plantLots.map((lot) => {
          const look = modules.lotLook(state, lot.id);
          return [lot.id, { look, title: lotNames[lot.id] ?? lot.id, note: lotNote(state, lot.id, look) }];
        }),
      ),
    );
  }, [map, state, lotNames]);

  return (
    <div className="city-map">
      <canvas ref={canvas} role="img" aria-label={T.newMap.label} data-testid="mappa" />
      <div ref={labels} className="city-map-labels" aria-hidden="true" />
    </div>
  );
}
